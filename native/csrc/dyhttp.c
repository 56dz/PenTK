/*
 * dyhttp —— 有道词典笔 X6 Pro Falcon 原生 HTTP JSAPI（纯 C）
 *
 * 为抖音客户端提供：
 *   1. startRequest(method, url, headersText, bodyStrOrArrayBuffer, timeoutMs, binaryResp)
 *      在后台线程用系统 libcurl 发请求，保留全部响应头（Set-Cookie / x-ms-token /
 *      x-tt-passport-mfa-token / bdturing-verify 等），支持二进制 ArrayBuffer 请求体与响应体
 *      （IM Protobuf 必需），自动启用 gzip/deflate 解压。
 *   2. takeResult(id)
 *      非阻塞轮询：未完成返回 null，完成返回对象
 *      { status, curlCode, insecure, error, headers: string[], body: string, buf?: ArrayBuffer }
 *   3. cancelAll()
 *      页面销毁时取消全部在途任务。
 *   4. writeQrPng(filename, base64Data)
 *      严格校验 filename 匹配 ^dy_qr_[a-zA-Z0-9_-]{1,40}\.png$ 后原子写入 /tmp/<filename>。
 *   5. cleanupQrFiles()
 *      清理 /tmp/dy_qr_*.png 临时二维码文件。
 *
 * 纯 C、固定功能、无任何 shell/子进程执行能力。
 */

#include <jquick_config.h>
#include <jsmodules/JSCModuleExtension.h>
#include <quickjs/quickjs.h>

#include <ctype.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

/* ---------------- libcurl 最小声明 ---------------- */
typedef void CURL;
struct curl_slist;
typedef struct curl_slist CURL_slist;

extern CURL *curl_easy_init(void);
extern void curl_easy_cleanup(CURL *handle);
extern int curl_easy_setopt(CURL *handle, int option, ...);
extern int curl_easy_perform(CURL *handle);
extern int curl_easy_getinfo(CURL *handle, int info, ...);
extern CURL_slist *curl_slist_append(CURL_slist *list, const char *s);
extern void curl_slist_free_all(CURL_slist *list);
extern const char *curl_easy_strerror(int code);

#define CURLOPT_WRITEDATA 10001
#define CURLOPT_URL 10002
#define CURLOPT_POSTFIELDS 10015
#define CURLOPT_HTTPHEADER 10023
#define CURLOPT_HEADERDATA 10029
#define CURLOPT_WRITEFUNCTION 20011
#define CURLOPT_HEADERFUNCTION 20079
#define CURLOPT_HTTPGET 80
#define CURLOPT_POST 47
#define CURLOPT_POSTFIELDSIZE 60
#define CURLOPT_CUSTOMREQUEST 10036
#define CURLOPT_TIMEOUT_MS 155
#define CURLOPT_CONNECTTIMEOUT_MS 156
#define CURLOPT_FOLLOWLOCATION 52
#define CURLOPT_MAXREDIRS 68
#define CURLOPT_SSL_VERIFYPEER 64
#define CURLOPT_SSL_VERIFYHOST 81
#define CURLOPT_NOSIGNAL 99
#define CURLOPT_ACCEPT_ENCODING 10102
#define CURLINFO_RESPONSE_CODE 0x200002

/* ---------------- 缓冲与响应头 ---------------- */
struct resp_buf {
    char *data;
    size_t len;
    size_t cap;
};

struct hdr_list {
    char **items;
    size_t count;
    size_t cap;
};

static char *dup_str(const char *s) {
    size_t n;
    char *p;
    if (!s) return NULL;
    n = strlen(s) + 1;
    p = (char *)malloc(n);
    if (p) memcpy(p, s, n);
    return p;
}

static void hdr_list_push(struct hdr_list *hl, const char *line, size_t n) {
    while (n > 0 && (line[n - 1] == '\r' || line[n - 1] == '\n' || line[n - 1] == ' ' || line[n - 1] == '\t')) {
        n--;
    }
    if (n == 0) return;
    /* 只保留含有 ':' 的响应头行（跳过 HTTP/1.1 200 OK 状态行） */
    if (!memchr(line, ':', n)) return;
    if (hl->count >= 512) return;
    if (hl->count >= hl->cap) {
        size_t cap = hl->cap ? hl->cap * 2 : 32;
        char **p = (char **)realloc(hl->items, cap * sizeof(char *));
        if (!p) return;
        hl->items = p;
        hl->cap = cap;
    }
    char *s = (char *)malloc(n + 1);
    if (!s) return;
    memcpy(s, line, n);
    s[n] = '\0';
    hl->items[hl->count++] = s;
}

static void hdr_list_free(struct hdr_list *hl) {
    size_t i;
    if (!hl) return;
    for (i = 0; i < hl->count; i++) free(hl->items[i]);
    free(hl->items);
    hl->items = NULL;
    hl->count = 0;
    hl->cap = 0;
}

static size_t write_cb(char *ptr, size_t size, size_t nmemb, void *userdata) {
    struct resp_buf *b = (struct resp_buf *)userdata;
    size_t n = size * nmemb;
    if (b->len + n > 8 * 1024 * 1024) return 0; /* 8MB 硬上限防爆内存 */
    if (b->len + n + 1 > b->cap) {
        size_t cap = b->cap ? b->cap : 4096;
        while (cap < b->len + n + 1) cap *= 2;
        char *p = (char *)realloc(b->data, cap);
        if (!p) return 0;
        b->data = p;
        b->cap = cap;
    }
    memcpy(b->data + b->len, ptr, n);
    b->len += n;
    b->data[b->len] = '\0';
    return n;
}

static size_t header_cb(char *ptr, size_t size, size_t nmemb, void *userdata) {
    struct hdr_list *hl = (struct hdr_list *)userdata;
    size_t n = size * nmemb;
    hdr_list_push(hl, ptr, n);
    return n;
}

static int is_cert_error(int code) {
    switch (code) {
        case 35:
        case 51:
        case 58:
        case 59:
        case 60:
        case 66:
        case 77:
        case 83:
        case 90:
        case 91:
            return 1;
        default:
            return 0;
    }
}

#define DYHTTP_JOB_TTL_MS 60000LL
#define DYHTTP_MAX_DONE_JOBS 32

static long long mono_now_ms(void) {
    struct timespec ts;
    if (clock_gettime(CLOCK_MONOTONIC, &ts) != 0) return 0;
    return (long long)ts.tv_sec * 1000LL + (long long)(ts.tv_nsec / 1000000L);
}

/* ---------------- 异步任务 ---------------- */
struct dy_job {
    int id;
    int state;      /* 0=进行中, 1=完成 */
    int cancelled;
    int binaryResp;
    long long finishedAtMs;
    char *method;
    char *url;
    char *headers;
    unsigned char *body;
    long bodyLen;
    long timeoutMs;

    /* 输出 */
    long status;
    int curlCode;
    int insecure;
    char *errMsg;
    struct resp_buf out;
    struct hdr_list respHeaders;
    struct dy_job *next;
};

static struct dy_job *g_jobs = NULL;
static pthread_mutex_t g_mu = PTHREAD_MUTEX_INITIALIZER;
static int g_next_id = 1;

static void job_free(struct dy_job *j) {
    if (!j) return;
    free(j->method);
    free(j->url);
    free(j->headers);
    free(j->body);
    free(j->errMsg);
    free(j->out.data);
    hdr_list_free(&j->respHeaders);
    free(j);
}

static void prune_stale_jobs_locked(long long nowMs) {
    struct dy_job **pp = &g_jobs;
    int doneCount = 0;

    while (*pp) {
        struct dy_job *j = *pp;
        if (j->state == 1 && nowMs > 0 && j->finishedAtMs > 0 &&
            (nowMs - j->finishedAtMs) > DYHTTP_JOB_TTL_MS) {
            *pp = j->next;
            job_free(j);
            continue;
        }
        if (j->state == 1) doneCount++;
        pp = &j->next;
    }

    while (doneCount > DYHTTP_MAX_DONE_JOBS) {
        struct dy_job **oldestPP = NULL;
        long long oldestTs = 0;
        for (pp = &g_jobs; *pp; pp = &(*pp)->next) {
            struct dy_job *j = *pp;
            if (j->state != 1) continue;
            if (!oldestPP || j->finishedAtMs < oldestTs) {
                oldestPP = pp;
                oldestTs = j->finishedAtMs;
            }
        }
        if (!oldestPP) break;
        struct dy_job *victim = *oldestPP;
        *oldestPP = victim->next;
        job_free(victim);
        doneCount--;
    }
}

static int perform_once(struct dy_job *j) {
    CURL *h;
    CURL_slist *list = NULL;
    int code;
    long status = 0;

    h = curl_easy_init();
    if (!h) {
        j->curlCode = -1;
        j->errMsg = dup_str("curl_easy_init failed");
        return -1;
    }
    if (j->headers && j->headers[0]) {
        char *copy = dup_str(j->headers);
        if (copy) {
            char *save = NULL;
            char *line = strtok_r(copy, "\n", &save);
            while (line) {
                size_t l = strlen(line);
                while (l > 0 && (line[l - 1] == '\r' || line[l - 1] == ' ' || line[l - 1] == '\t')) {
                    line[--l] = '\0';
                }
                if (l > 0) list = curl_slist_append(list, line);
                line = strtok_r(NULL, "\n", &save);
            }
            free(copy);
        }
    }

    curl_easy_setopt(h, CURLOPT_URL, j->url);
    if (list) curl_easy_setopt(h, CURLOPT_HTTPHEADER, list);

    if (j->method && (strcasecmp(j->method, "POST") == 0)) {
        curl_easy_setopt(h, CURLOPT_POST, 1L);
        curl_easy_setopt(h, CURLOPT_POSTFIELDS, j->body ? (const char *)j->body : "");
        curl_easy_setopt(h, CURLOPT_POSTFIELDSIZE, j->bodyLen);
    } else if (j->method && (strcasecmp(j->method, "HEAD") == 0)) {
        curl_easy_setopt(h, CURLOPT_CUSTOMREQUEST, "HEAD");
    } else {
        curl_easy_setopt(h, CURLOPT_HTTPGET, 1L);
    }

    curl_easy_setopt(h, CURLOPT_WRITEFUNCTION, write_cb);
    curl_easy_setopt(h, CURLOPT_WRITEDATA, &j->out);
    curl_easy_setopt(h, CURLOPT_HEADERFUNCTION, header_cb);
    curl_easy_setopt(h, CURLOPT_HEADERDATA, &j->respHeaders);
    curl_easy_setopt(h, CURLOPT_TIMEOUT_MS, j->timeoutMs);
    curl_easy_setopt(h, CURLOPT_CONNECTTIMEOUT_MS, 15000L);
    /* 禁止 libcurl 自动跟随重定向，防止自定义 Cookie 头在跨域跳转时泄露 */
    curl_easy_setopt(h, CURLOPT_FOLLOWLOCATION, 0L);
    curl_easy_setopt(h, CURLOPT_MAXREDIRS, 0L);
    curl_easy_setopt(h, CURLOPT_NOSIGNAL, 1L);
    /* 允许 gzip/deflate 透明解压（设备已链接 zlib 1.2.11） */
    curl_easy_setopt(h, CURLOPT_ACCEPT_ENCODING, "");

    /* 始终严格校验 TLS 证书与主机名，严禁静默降级 */
    curl_easy_setopt(h, CURLOPT_SSL_VERIFYPEER, 1L);
    curl_easy_setopt(h, CURLOPT_SSL_VERIFYHOST, 2L);

    code = curl_easy_perform(h);
    j->curlCode = code;
    j->insecure = 0;
    if (code == 0) {
        curl_easy_getinfo(h, CURLINFO_RESPONSE_CODE, &status);
        j->status = status;
    } else {
        char tmp[192];
        const char *msg = curl_easy_strerror(code);
        if (is_cert_error(code)) {
            snprintf(tmp, sizeof(tmp), "CERT_VERIFY_FAILED: curl#%d: %s", code, msg ? msg : "unknown");
        } else {
            snprintf(tmp, sizeof(tmp), "curl#%d: %s", code, msg ? msg : "unknown");
        }
        j->errMsg = dup_str(tmp);
    }

    if (list) curl_slist_free_all(list);
    curl_easy_cleanup(h);
    return code == 0 ? 0 : -1;
}

static void *job_thread(void *arg) {
    struct dy_job *j = (struct dy_job *)arg;
    perform_once(j);

    pthread_mutex_lock(&g_mu);
    j->state = 1;
    j->finishedAtMs = mono_now_ms();
    if (j->cancelled) {
        struct dy_job **pp = &g_jobs;
        while (*pp && *pp != j) pp = &(*pp)->next;
        if (*pp == j) *pp = j->next;
        pthread_mutex_unlock(&g_mu);
        job_free(j);
        return NULL;
    }
    prune_stale_jobs_locked(j->finishedAtMs);
    pthread_mutex_unlock(&g_mu);
    return NULL;
}

/* startRequest(method, url, headersText, bodyStrOrArrayBuffer, timeoutMs, binaryResp) -> id */
static JSValue js_start_request(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    const char *method = NULL;
    const char *url = NULL;
    const char *headers = NULL;
    int timeoutMs = 20000;
    int binaryResp = 0;
    struct dy_job *j = NULL;
    pthread_t th;
    size_t abLen = 0;
    uint8_t *abPtr = NULL;

    (void)this_val;
    if (argc < 2) {
        return JS_ThrowTypeError(ctx, "dyhttp.startRequest(method, url, headers, body, timeoutMs, binaryResp)");
    }
    method = JS_ToCString(ctx, argv[0]);
    url = JS_ToCString(ctx, argv[1]);
    if (!method || !url) {
        if (method) JS_FreeCString(ctx, method);
        if (url) JS_FreeCString(ctx, url);
        return JS_EXCEPTION;
    }
    if (argc > 2 && !JS_IsUndefined(argv[2]) && !JS_IsNull(argv[2])) {
        headers = JS_ToCString(ctx, argv[2]);
    }
    if (argc > 4 && !JS_IsUndefined(argv[4]) && !JS_IsNull(argv[4])) {
        JS_ToInt32(ctx, &timeoutMs, argv[4]);
    }
    if (timeoutMs <= 0) timeoutMs = 20000;
    if (argc > 5 && JS_ToBool(ctx, argv[5]) > 0) binaryResp = 1;

    j = (struct dy_job *)calloc(1, sizeof(struct dy_job));
    if (!j) {
        JS_FreeCString(ctx, method);
        JS_FreeCString(ctx, url);
        if (headers) JS_FreeCString(ctx, headers);
        return JS_NewInt32(ctx, 0);
    }

    j->method = dup_str(method);
    j->url = dup_str(url);
    j->headers = dup_str(headers ? headers : "");
    j->timeoutMs = (long)timeoutMs;
    j->binaryResp = binaryResp;

    JS_FreeCString(ctx, method);
    JS_FreeCString(ctx, url);
    if (headers) JS_FreeCString(ctx, headers);

    if (argc > 3 && !JS_IsUndefined(argv[3]) && !JS_IsNull(argv[3])) {
        /* 检测 ArrayBuffer（用于 IM Protobuf 二进制 POST） */
        abPtr = JS_GetArrayBuffer(ctx, &abLen, argv[3]);
        if (abPtr != NULL) {
            if (abLen > 0) {
                j->body = (unsigned char *)malloc(abLen + 1);
                if (!j->body) {
                    job_free(j);
                    return JS_NewInt32(ctx, 0);
                }
                memcpy(j->body, abPtr, abLen);
                j->body[abLen] = 0;
                j->bodyLen = (long)abLen;
            }
        } else {
            /* 清除 JS_GetArrayBuffer 在非 ArrayBuffer 参数上设置的 TypeError */
            JSValue exc = JS_GetException(ctx);
            JS_FreeValue(ctx, exc);
            size_t strLen = 0;
            const char *bodyStr = JS_ToCStringLen(ctx, &strLen, argv[3]);
            if (bodyStr) {
                j->body = (unsigned char *)malloc(strLen + 1);
                if (!j->body) {
                    JS_FreeCString(ctx, bodyStr);
                    job_free(j);
                    return JS_NewInt32(ctx, 0);
                }
                memcpy(j->body, bodyStr, strLen);
                j->body[strLen] = 0;
                j->bodyLen = (long)strLen;
                JS_FreeCString(ctx, bodyStr);
            }
        }
    }

    if (!j->method || !j->url || !j->headers) {
        job_free(j);
        return JS_NewInt32(ctx, 0);
    }

    pthread_mutex_lock(&g_mu);
    prune_stale_jobs_locked(mono_now_ms());
    j->id = g_next_id++;
    j->next = g_jobs;
    g_jobs = j;
    pthread_mutex_unlock(&g_mu);

    if (pthread_create(&th, NULL, job_thread, j) != 0) {
        pthread_mutex_lock(&g_mu);
        struct dy_job **pp = &g_jobs;
        while (*pp && *pp != j) pp = &(*pp)->next;
        if (*pp == j) *pp = j->next;
        pthread_mutex_unlock(&g_mu);
        job_free(j);
        return JS_NewInt32(ctx, 0);
    }
    pthread_detach(th);
    return JS_NewInt32(ctx, j->id);
}

/* takeResult(id) -> null | { status, curlCode, insecure, error, headers, body, buf? } */
static JSValue js_take_result(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    int id = 0;
    struct dy_job **pp;
    struct dy_job *j;
    JSValue obj, arr;
    size_t i;

    (void)this_val;
    if (argc < 1) return JS_NULL;
    JS_ToInt32(ctx, &id, argv[0]);
    if (id <= 0) return JS_NULL;

    pthread_mutex_lock(&g_mu);
    prune_stale_jobs_locked(mono_now_ms());
    pp = &g_jobs;
    while (*pp && (*pp)->id != id) pp = &(*pp)->next;
    j = *pp;
    if (!j || j->state != 1) {
        pthread_mutex_unlock(&g_mu);
        return JS_NULL;
    }
    *pp = j->next;
    pthread_mutex_unlock(&g_mu);

    obj = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx, obj, "status", JS_NewInt32(ctx, (int)j->status));
    JS_SetPropertyStr(ctx, obj, "curlCode", JS_NewInt32(ctx, j->curlCode));
    JS_SetPropertyStr(ctx, obj, "insecure", JS_NewBool(ctx, j->insecure));
    if (j->errMsg) JS_SetPropertyStr(ctx, obj, "error", JS_NewString(ctx, j->errMsg));
    else JS_SetPropertyStr(ctx, obj, "error", JS_NULL);

    arr = JS_NewArray(ctx);
    for (i = 0; i < j->respHeaders.count; i++) {
        JS_SetPropertyUint32(ctx, arr, (uint32_t)i, JS_NewString(ctx, j->respHeaders.items[i]));
    }
    JS_SetPropertyStr(ctx, obj, "headers", arr);

    if (j->binaryResp) {
        JS_SetPropertyStr(ctx, obj, "body", JS_NewString(ctx, ""));
        if (j->out.data && j->out.len > 0) {
            JS_SetPropertyStr(ctx, obj, "buf",
                              JS_NewArrayBufferCopy(ctx, (const uint8_t *)j->out.data, j->out.len));
        } else {
            JS_SetPropertyStr(ctx, obj, "buf", JS_UNDEFINED);
        }
    } else {
        JS_SetPropertyStr(ctx, obj, "body",
                          JS_NewStringLen(ctx, j->out.data ? j->out.data : "", j->out.len));
    }

    job_free(j);
    return obj;
}

static JSValue js_cancel(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    int id = 0;
    struct dy_job **pp;
    (void)this_val;
    if (argc < 1) return JS_NewBool(ctx, 0);
    JS_ToInt32(ctx, &id, argv[0]);
    if (id <= 0) return JS_NewBool(ctx, 0);
    pthread_mutex_lock(&g_mu);
    pp = &g_jobs;
    while (*pp && (*pp)->id != id) pp = &(*pp)->next;
    if (*pp) {
        struct dy_job *j = *pp;
        if (j->state == 1) {
            *pp = j->next;
            pthread_mutex_unlock(&g_mu);
            job_free(j);
            return JS_NewBool(ctx, 1);
        }
        j->cancelled = 1;
        pthread_mutex_unlock(&g_mu);
        return JS_NewBool(ctx, 1);
    }
    pthread_mutex_unlock(&g_mu);
    return JS_NewBool(ctx, 0);
}

static JSValue js_cancel_all(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    struct dy_job **pp;
    (void)this_val;
    (void)argc;
    (void)argv;
    pthread_mutex_lock(&g_mu);
    pp = &g_jobs;
    while (*pp) {
        struct dy_job *j = *pp;
        if (j->state == 1) {
            *pp = j->next;
            job_free(j);
        } else {
            j->cancelled = 1;
            pp = &j->next;
        }
    }
    pthread_mutex_unlock(&g_mu);
    return JS_UNDEFINED;
}

/* ---------------- 二维码 PNG 写入（严格白名单文件名） ---------------- */
static int is_valid_qr_filename(const char *name) {
    size_t n, i;
    if (!name) return 0;
    n = strlen(name);
    /* dy_qr_ (6) + 1..40 chars + .png (4) */
    if (n < 11 || n > 50) return 0;
    if (strncmp(name, "dy_qr_", 6) != 0) return 0;
    if (strcmp(name + n - 4, ".png") != 0) return 0;
    for (i = 6; i < n - 4; i++) {
        unsigned char c = (unsigned char)name[i];
        if (!(isalnum(c) || c == '_' || c == '-')) return 0;
    }
    return 1;
}

static int b64_val(unsigned char c) {
    if (c >= 'A' && c <= 'Z') return c - 'A';
    if (c >= 'a' && c <= 'z') return c - 'a' + 26;
    if (c >= '0' && c <= '9') return c - '0' + 52;
    if (c == '+' || c == '-') return 62;
    if (c == '/' || c == '_') return 63;
    return -1;
}

static unsigned char *b64_decode(const char *src, size_t len, size_t *outLen) {
    unsigned char *out = (unsigned char *)malloc((len / 4 + 2) * 3);
    size_t i = 0, o = 0;
    int buf[4];
    int nb = 0;
    if (!out) return NULL;
    for (i = 0; i < len; i++) {
        unsigned char c = (unsigned char)src[i];
        if (c == '=') break;
        int v = b64_val(c);
        if (v < 0) continue;
        buf[nb++] = v;
        if (nb == 4) {
            out[o++] = (unsigned char)((buf[0] << 2) | (buf[1] >> 4));
            out[o++] = (unsigned char)(((buf[1] & 15) << 4) | (buf[2] >> 2));
            out[o++] = (unsigned char)(((buf[2] & 3) << 6) | buf[3]);
            nb = 0;
        }
    }
    if (nb == 2) {
        out[o++] = (unsigned char)((buf[0] << 2) | (buf[1] >> 4));
    } else if (nb == 3) {
        out[o++] = (unsigned char)((buf[0] << 2) | (buf[1] >> 4));
        out[o++] = (unsigned char)(((buf[1] & 15) << 4) | (buf[2] >> 2));
    }
    *outLen = o;
    return out;
}

static JSValue js_write_qr_png(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    const char *name = NULL;
    const char *b64 = NULL;
    size_t b64Len = 0;
    size_t binLen = 0;
    unsigned char *bin = NULL;
    char tmpPath[96];
    char finalPath[96];
    JSValue res = JS_NewObject(ctx);

    (void)this_val;
    if (argc < 2) {
        JS_SetPropertyStr(ctx, res, "ok", JS_NewBool(ctx, 0));
        JS_SetPropertyStr(ctx, res, "error", JS_NewString(ctx, "missing args"));
        return res;
    }
    name = JS_ToCString(ctx, argv[0]);
    b64 = JS_ToCStringLen(ctx, &b64Len, argv[1]);
    if (!name || !b64 || !is_valid_qr_filename(name)) {
        if (name) JS_FreeCString(ctx, name);
        if (b64) JS_FreeCString(ctx, b64);
        JS_SetPropertyStr(ctx, res, "ok", JS_NewBool(ctx, 0));
        JS_SetPropertyStr(ctx, res, "error", JS_NewString(ctx, "invalid qr filename"));
        return res;
    }

    /* 剥离可能存在的 data:image/png;base64, 前缀 */
    const char *comma = (const char *)memchr(b64, ',', b64Len);
    const char *payload = comma ? (comma + 1) : b64;
    size_t payLen = comma ? (size_t)((b64 + b64Len) - payload) : b64Len;

    bin = b64_decode(payload, payLen, &binLen);
    JS_FreeCString(ctx, b64);
    static const unsigned char PNG_MAGIC[8] = {0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    int fd = -1;
    size_t written = 0;

    if (!bin || binLen < 8 || binLen > 512 * 1024 || memcmp(bin, PNG_MAGIC, 8) != 0) {
        free(bin);
        JS_FreeCString(ctx, name);
        JS_SetPropertyStr(ctx, res, "ok", JS_NewBool(ctx, 0));
        JS_SetPropertyStr(ctx, res, "error", JS_NewString(ctx, "bad png data"));
        return res;
    }

    snprintf(tmpPath, sizeof(tmpPath), "/tmp/.%s.part", name);
    snprintf(finalPath, sizeof(finalPath), "/tmp/%s", name);
    JS_FreeCString(ctx, name);

    fd = open(tmpPath, O_WRONLY | O_CREAT | O_TRUNC | O_CLOEXEC | O_NOFOLLOW, 0600);
    if (fd < 0) {
        free(bin);
        JS_SetPropertyStr(ctx, res, "ok", JS_NewBool(ctx, 0));
        JS_SetPropertyStr(ctx, res, "error", JS_NewString(ctx, "open failed"));
        return res;
    }
    while (written < binLen) {
        ssize_t w = write(fd, bin + written, binLen - written);
        if (w <= 0) break;
        written += (size_t)w;
    }
    close(fd);
    free(bin);
    if (written != binLen || rename(tmpPath, finalPath) != 0) {
        unlink(tmpPath);
        JS_SetPropertyStr(ctx, res, "ok", JS_NewBool(ctx, 0));
        JS_SetPropertyStr(ctx, res, "error", JS_NewString(ctx, "write failed"));
        return res;
    }

    JS_SetPropertyStr(ctx, res, "ok", JS_NewBool(ctx, 1));
    JS_SetPropertyStr(ctx, res, "path", JS_NewString(ctx, finalPath));
    JS_SetPropertyStr(ctx, res, "size", JS_NewInt32(ctx, (int)binLen));
    return res;
}

static int cleanup_qr_files_internal(void) {
    DIR *d = opendir("/tmp");
    int removed = 0;
    if (d) {
        struct dirent *ent;
        while ((ent = readdir(d)) != NULL) {
            if (is_valid_qr_filename(ent->d_name)) {
                char p[96];
                snprintf(p, sizeof(p), "/tmp/%s", ent->d_name);
                if (unlink(p) == 0) removed++;
            }
        }
        closedir(d);
    }
    return removed;
}

static JSValue js_cleanup_qr_files(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    (void)this_val;
    (void)argc;
    (void)argv;
    return JS_NewInt32(ctx, cleanup_qr_files_internal());
}

/* ---------------- 模块注册 ---------------- */
static int dyhttp_module_init(JSContext *ctx, JSModuleDef *m) {
    JSValue def = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx, def, "startRequest", JS_NewCFunction(ctx, js_start_request, "startRequest", 6));
    JS_SetPropertyStr(ctx, def, "takeResult", JS_NewCFunction(ctx, js_take_result, "takeResult", 1));
    JS_SetPropertyStr(ctx, def, "cancel", JS_NewCFunction(ctx, js_cancel, "cancel", 1));
    JS_SetPropertyStr(ctx, def, "cancelAll", JS_NewCFunction(ctx, js_cancel_all, "cancelAll", 0));
    JS_SetPropertyStr(ctx, def, "writeQrPng", JS_NewCFunction(ctx, js_write_qr_png, "writeQrPng", 2));
    JS_SetPropertyStr(ctx, def, "cleanupQrFiles", JS_NewCFunction(ctx, js_cleanup_qr_files, "cleanupQrFiles", 0));

    JS_SetModuleExport(ctx, m, "default", def);
    JS_SetModuleExport(ctx, m, "startRequest", JS_NewCFunction(ctx, js_start_request, "startRequest", 6));
    JS_SetModuleExport(ctx, m, "takeResult", JS_NewCFunction(ctx, js_take_result, "takeResult", 1));
    JS_SetModuleExport(ctx, m, "cancel", JS_NewCFunction(ctx, js_cancel, "cancel", 1));
    JS_SetModuleExport(ctx, m, "cancelAll", JS_NewCFunction(ctx, js_cancel_all, "cancelAll", 0));
    JS_SetModuleExport(ctx, m, "writeQrPng", JS_NewCFunction(ctx, js_write_qr_png, "writeQrPng", 2));
    JS_SetModuleExport(ctx, m, "cleanupQrFiles", JS_NewCFunction(ctx, js_cleanup_qr_files, "cleanupQrFiles", 0));
    return 0;
}

static JSModuleDef *dyhttp_module_load(JSContext *ctx, const char *moduleName) {
    if (strcmp(moduleName, "dyhttp") == 0) {
        JSModuleDef *m = JS_NewCModule(ctx, moduleName, dyhttp_module_init);
        if (!m) return NULL;
        JS_AddModuleExport(ctx, m, "default");
        JS_AddModuleExport(ctx, m, "startRequest");
        JS_AddModuleExport(ctx, m, "takeResult");
        JS_AddModuleExport(ctx, m, "cancel");
        JS_AddModuleExport(ctx, m, "cancelAll");
        JS_AddModuleExport(ctx, m, "writeQrPng");
        JS_AddModuleExport(ctx, m, "cleanupQrFiles");
        return m;
    }
    return NULL;
}

extern void registerCModuleLoader(const char *moduleName, LoadCModuleFunction loader);

JQUICK_EXPORT void custom_init_jsapis(void) {
    cleanup_qr_files_internal();
    registerCModuleLoader("dyhttp", &dyhttp_module_load);
}
