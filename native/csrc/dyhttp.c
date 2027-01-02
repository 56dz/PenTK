/*
 * dyhttp —— 有道词典笔 X6 Pro Falcon 原生 HTTP JSAPI（纯 C）
 *
 * 为抖音客户端提供：
 *   1. startRequest(method, url, headersText, bodyStrOrArrayBuffer, timeoutMs, binaryResp, discardBody)
 *      在固定线程池用系统 libcurl 发请求（共享 DNS/TLS 会话 + 持久连接复用 + 可立即中断取消），
 *      保留全部响应头（Set-Cookie / x-ms-token / x-tt-passport-mfa-token / bdturing-verify 等），
 *      支持二进制 ArrayBuffer 请求体与响应体（IM Protobuf 必需），自动启用 gzip/deflate 解压。
 *   2. takeResult(id)
 *      非阻塞轮询：未完成返回 null，完成返回对象
 *      { status, curlCode, insecure, error, headers: string[], body: string, buf?: ArrayBuffer }
 *   3. cancel(id) / cancelAll()
 *      通过 CURLOPT_XFERINFOFUNCTION 立即中止在途 libcurl 传输。
 *   4. writeQrPng(filename, base64Data)
 *      严格校验 filename 匹配 ^dy_qr_[a-zA-Z0-9_-]{1,40}\.png$ 后原子写入 /tmp/<filename>。
 *   5. cleanupQrFiles()
 *      清理 /tmp/dy_qr_*.png 临时二维码文件。
 *   6. startCacheImage(url, cacheKey) / takeCacheImage(id) / cancelCacheImage(id) / cleanupImageCache()
 *      固定图片线程池异步下载至 /tmp/dy_img/，魔数识别 PNG/JPEG/GIF/WebP/HEIC；
 *      WebP（含动画 WebP 首帧抽取）/GIF/HEIC 通过固定路径 /usr/bin/ffmpeg (fork+execl，无 shell，带 6s 超时) 转为 PNG。
 *
 * 纯 C、固定功能、无任何 shell 执行能力。
 */

#include <jquick_config.h>
#include <jsmodules/JSCModuleExtension.h>
#include <quickjs/quickjs.h>

#include <ctype.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <pthread.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

/* ---------------- libcurl 最小声明 ---------------- */
typedef void CURL;
typedef void CURLSH;
struct curl_slist;
typedef struct curl_slist CURL_slist;

extern int curl_global_init(long flags);
extern CURL *curl_easy_init(void);
extern void curl_easy_reset(CURL *handle);
extern void curl_easy_cleanup(CURL *handle);
extern int curl_easy_setopt(CURL *handle, int option, ...);
extern int curl_easy_perform(CURL *handle);
extern int curl_easy_getinfo(CURL *handle, int info, ...);
extern CURL_slist *curl_slist_append(CURL_slist *list, const char *s);
extern void curl_slist_free_all(CURL_slist *list);
extern const char *curl_easy_strerror(int code);
extern CURLSH *curl_share_init(void);
extern int curl_share_setopt(CURLSH *share, int option, ...);
extern int curl_share_cleanup(CURLSH *share);

#define CURL_GLOBAL_DEFAULT 3L

#define CURLOPT_WRITEDATA 10001
#define CURLOPT_URL 10002
#define CURLOPT_POSTFIELDS 10015
#define CURLOPT_HTTPHEADER 10023
#define CURLOPT_HEADERDATA 10029
#define CURLOPT_XFERINFODATA 10057
#define CURLOPT_SHARE 10100
#define CURLOPT_WRITEFUNCTION 20011
#define CURLOPT_HEADERFUNCTION 20079
#define CURLOPT_XFERINFOFUNCTION 20219
#define CURLOPT_NOPROGRESS 43
#define CURLOPT_NOBODY 44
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

#define CURLSHOPT_SHARE 1
#define CURLSHOPT_LOCKFUNC 3
#define CURLSHOPT_UNLOCKFUNC 4
#define CURL_LOCK_DATA_DNS 3
#define CURL_LOCK_DATA_SSL_SESSION 4

/* ---------------- libcurl 全局初始化与共享句柄（DNS + TLS 会话复用） ---------------- */
static pthread_once_t g_curl_once = PTHREAD_ONCE_INIT;
static CURLSH *g_curl_share = NULL;
static pthread_mutex_t g_share_mus[8] = {
    PTHREAD_MUTEX_INITIALIZER, PTHREAD_MUTEX_INITIALIZER,
    PTHREAD_MUTEX_INITIALIZER, PTHREAD_MUTEX_INITIALIZER,
    PTHREAD_MUTEX_INITIALIZER, PTHREAD_MUTEX_INITIALIZER,
    PTHREAD_MUTEX_INITIALIZER, PTHREAD_MUTEX_INITIALIZER
};

static void share_lock_cb(CURL *handle, int data, int access, void *userptr) {
    (void)handle;
    (void)access;
    (void)userptr;
    pthread_mutex_lock(&g_share_mus[data & 7]);
}

static void share_unlock_cb(CURL *handle, int data, void *userptr) {
    (void)handle;
    (void)userptr;
    pthread_mutex_unlock(&g_share_mus[data & 7]);
}

static void init_curl_global_impl(void) {
    curl_global_init(CURL_GLOBAL_DEFAULT);
    g_curl_share = curl_share_init();
    if (g_curl_share) {
        curl_share_setopt(g_curl_share, CURLSHOPT_LOCKFUNC, share_lock_cb);
        curl_share_setopt(g_curl_share, CURLSHOPT_UNLOCKFUNC, share_unlock_cb);
        curl_share_setopt(g_curl_share, CURLSHOPT_SHARE, CURL_LOCK_DATA_DNS);
        curl_share_setopt(g_curl_share, CURLSHOPT_SHARE, CURL_LOCK_DATA_SSL_SESSION);
    }
}

static void ensure_curl_global(void) {
    pthread_once(&g_curl_once, init_curl_global_impl);
}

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
    size_t n;
    if (size != 0 && nmemb > ((size_t)-1) / size) return 0;
    n = size * nmemb;
    if (n > 8 * 1024 * 1024 || b->len > 8 * 1024 * 1024 - n) return 0; /* 8MB 硬上限防爆内存 */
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

static size_t discard_write_cb(char *ptr, size_t size, size_t nmemb, void *userdata) {
    (void)ptr;
    (void)userdata;
    return size * nmemb;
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
#define DYHTTP_PRUNE_INTERVAL_MS 5000LL
#define DYHTTP_MAX_DONE_JOBS 32
#define DYHTTP_HTTP_WORKERS 4
#define DYHTTP_MAX_QUEUE 64

static long long mono_now_ms(void) {
    struct timespec ts;
    if (clock_gettime(CLOCK_MONOTONIC, &ts) != 0) return 0;
    return (long long)ts.tv_sec * 1000LL + (long long)(ts.tv_nsec / 1000000L);
}

/* ---------------- 异步 HTTP 任务与固定线程池 ---------------- */
struct dy_job {
    int id;
    int state;          /* 0=进行中/排队中, 1=完成 */
    int cancelled;      /* atomic: 1=已取消 */
    int binaryResp;
    int discardBody;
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
    struct dy_job *next;    /* g_jobs 链表 */
    struct dy_job *qnext;   /* g_http_q 队列链表 */
};

static struct dy_job *g_jobs = NULL;
static struct dy_job *g_http_q_head = NULL;
static struct dy_job *g_http_q_tail = NULL;
static int g_http_q_len = 0;
static int g_http_pool_started = 0;
static long long g_http_last_prune_ms = 0;
static pthread_mutex_t g_mu = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t g_http_cv = PTHREAD_COND_INITIALIZER;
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

static void job_free_list(struct dy_job *list) {
    while (list) {
        struct dy_job *next = list->next;
        job_free(list);
        list = next;
    }
}

/* 在持锁状态下摘除过期/超量已完成任务，返回待在锁外释放的链表 */
static struct dy_job *detach_stale_jobs_locked(long long nowMs, int force) {
    struct dy_job **pp = &g_jobs;
    struct dy_job *victims = NULL;
    int doneCount = 0;

    if (!force && nowMs > 0 && g_http_last_prune_ms > 0 &&
        (nowMs - g_http_last_prune_ms) < DYHTTP_PRUNE_INTERVAL_MS) {
        return NULL;
    }
    g_http_last_prune_ms = nowMs;

    while (*pp) {
        struct dy_job *j = *pp;
        if (j->state == 1 && nowMs > 0 && j->finishedAtMs > 0 &&
            (nowMs - j->finishedAtMs) > DYHTTP_JOB_TTL_MS) {
            *pp = j->next;
            j->next = victims;
            victims = j;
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
        victim->next = victims;
        victims = victim;
        doneCount--;
    }
    return victims;
}

static int http_xfer_progress_cb(void *clientp, long long dltotal, long long dlnow,
                                 long long ultotal, long long ulnow) {
    struct dy_job *j = (struct dy_job *)clientp;
    (void)dltotal;
    (void)dlnow;
    (void)ultotal;
    (void)ulnow;
    if (j && __atomic_load_n(&j->cancelled, __ATOMIC_RELAXED)) {
        return 1; /* 非 0 立即中止 libcurl 传输 */
    }
    return 0;
}

static int perform_once(CURL *h, struct dy_job *j) {
    CURL_slist *list = NULL;
    int code;
    long status = 0;

    if (!h) {
        j->curlCode = -1;
        j->errMsg = dup_str("curl handle unavailable");
        return -1;
    }

    curl_easy_reset(h);
    if (g_curl_share) {
        curl_easy_setopt(h, CURLOPT_SHARE, g_curl_share);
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
        curl_easy_setopt(h, CURLOPT_NOBODY, 1L);
        curl_easy_setopt(h, CURLOPT_CUSTOMREQUEST, "HEAD");
    } else {
        curl_easy_setopt(h, CURLOPT_HTTPGET, 1L);
    }

    if (j->discardBody) {
        curl_easy_setopt(h, CURLOPT_WRITEFUNCTION, discard_write_cb);
        curl_easy_setopt(h, CURLOPT_WRITEDATA, NULL);
    } else {
        curl_easy_setopt(h, CURLOPT_WRITEFUNCTION, write_cb);
        curl_easy_setopt(h, CURLOPT_WRITEDATA, &j->out);
    }
    curl_easy_setopt(h, CURLOPT_HEADERFUNCTION, header_cb);
    curl_easy_setopt(h, CURLOPT_HEADERDATA, &j->respHeaders);
    curl_easy_setopt(h, CURLOPT_NOPROGRESS, 0L);
    curl_easy_setopt(h, CURLOPT_XFERINFOFUNCTION, http_xfer_progress_cb);
    curl_easy_setopt(h, CURLOPT_XFERINFODATA, j);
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
    return code == 0 ? 0 : -1;
}

static void *http_worker_main(void *arg) {
    CURL *h = NULL;
    (void)arg;
    ensure_curl_global();
    h = curl_easy_init();

    for (;;) {
        struct dy_job *j = NULL;
        struct dy_job *victims = NULL;
        int isCancelled = 0;

        pthread_mutex_lock(&g_mu);
        while (!g_http_q_head) {
            pthread_cond_wait(&g_http_cv, &g_mu);
        }
        j = g_http_q_head;
        g_http_q_head = j->qnext;
        if (!g_http_q_head) g_http_q_tail = NULL;
        j->qnext = NULL;
        if (g_http_q_len > 0) g_http_q_len--;
        isCancelled = __atomic_load_n(&j->cancelled, __ATOMIC_RELAXED);
        pthread_mutex_unlock(&g_mu);

        if (!isCancelled) {
            if (!h) h = curl_easy_init();
            perform_once(h, j);
        }

        pthread_mutex_lock(&g_mu);
        j->state = 1;
        j->finishedAtMs = mono_now_ms();
        if (__atomic_load_n(&j->cancelled, __ATOMIC_RELAXED)) {
            struct dy_job **pp = &g_jobs;
            while (*pp && *pp != j) pp = &(*pp)->next;
            if (*pp == j) *pp = j->next;
            pthread_mutex_unlock(&g_mu);
            job_free(j);
            continue;
        }
        victims = detach_stale_jobs_locked(j->finishedAtMs, 1);
        pthread_mutex_unlock(&g_mu);
        job_free_list(victims);
    }
    if (h) curl_easy_cleanup(h);
    return NULL;
}

static int ensure_http_pool_locked(void) {
    int i;
    int started = 0;
    if (g_http_pool_started) return 0;
    for (i = 0; i < DYHTTP_HTTP_WORKERS; i++) {
        pthread_t th;
        if (pthread_create(&th, NULL, http_worker_main, NULL) == 0) {
            pthread_detach(th);
            started++;
        }
    }
    if (started > 0) {
        g_http_pool_started = 1;
        return 0;
    }
    return -1;
}

/* startRequest(method, url, headersText, bodyStrOrArrayBuffer, timeoutMs, binaryResp, discardBody) -> id */
static JSValue js_start_request(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    const char *method = NULL;
    const char *url = NULL;
    const char *headers = NULL;
    int timeoutMs = 20000;
    int binaryResp = 0;
    int discardBody = 0;
    struct dy_job *j = NULL;
    struct dy_job *victims = NULL;
    size_t abLen = 0;
    uint8_t *abPtr = NULL;

    (void)this_val;
    if (argc < 2) {
        return JS_ThrowTypeError(ctx, "dyhttp.startRequest(method, url, headers, body, timeoutMs, binaryResp, discardBody)");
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
    if (argc > 6 && JS_ToBool(ctx, argv[6]) > 0) discardBody = 1;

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
    j->discardBody = discardBody;

    JS_FreeCString(ctx, method);
    JS_FreeCString(ctx, url);
    if (headers) JS_FreeCString(ctx, headers);

    if (argc > 3 && !JS_IsUndefined(argv[3]) && !JS_IsNull(argv[3])) {
        /* 仅当参数为对象时检测 ArrayBuffer，避免对字符串抛 TypeError 异常 */
        if (JS_IsObject(argv[3])) {
            abPtr = JS_GetArrayBuffer(ctx, &abLen, argv[3]);
            if (abPtr == NULL) {
                JSValue exc = JS_GetException(ctx);
                JS_FreeValue(ctx, exc);
            }
        }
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

    ensure_curl_global();

    pthread_mutex_lock(&g_mu);
    if (g_http_q_len >= DYHTTP_MAX_QUEUE || ensure_http_pool_locked() != 0) {
        pthread_mutex_unlock(&g_mu);
        job_free(j);
        return JS_NewInt32(ctx, 0);
    }
    victims = detach_stale_jobs_locked(mono_now_ms(), 0);
    j->id = g_next_id++;
    j->next = g_jobs;
    g_jobs = j;
    j->qnext = NULL;
    if (g_http_q_tail) {
        g_http_q_tail->qnext = j;
        g_http_q_tail = j;
    } else {
        g_http_q_head = g_http_q_tail = j;
    }
    g_http_q_len++;
    pthread_cond_signal(&g_http_cv);
    pthread_mutex_unlock(&g_mu);

    job_free_list(victims);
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
    } else if (j->discardBody) {
        JS_SetPropertyStr(ctx, obj, "body", JS_NewString(ctx, ""));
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
        __atomic_store_n(&j->cancelled, 1, __ATOMIC_RELAXED);
        pthread_mutex_unlock(&g_mu);
        return JS_NewBool(ctx, 1);
    }
    pthread_mutex_unlock(&g_mu);
    return JS_NewBool(ctx, 0);
}

static JSValue js_cancel_all(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    struct dy_job **pp;
    struct dy_job *victims = NULL;
    (void)this_val;
    (void)argc;
    (void)argv;
    pthread_mutex_lock(&g_mu);
    pp = &g_jobs;
    while (*pp) {
        struct dy_job *j = *pp;
        if (j->state == 1) {
            *pp = j->next;
            j->next = victims;
            victims = j;
        } else {
            __atomic_store_n(&j->cancelled, 1, __ATOMIC_RELAXED);
            pp = &j->next;
        }
    }
    pthread_mutex_unlock(&g_mu);
    job_free_list(victims);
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
        if (w < 0) {
            if (errno == EINTR) continue;
            break;
        }
        if (w == 0) break;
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

static int g_qr_cleanup_running = 0;

static void *qr_cleanup_bg_thread(void *arg) {
    (void)arg;
    cleanup_qr_files_internal();
    __atomic_store_n(&g_qr_cleanup_running, 0, __ATOMIC_RELEASE);
    return NULL;
}

static JSValue js_cleanup_qr_files(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    int expected = 0;
    (void)this_val;
    (void)argc;
    (void)argv;
    if (__atomic_compare_exchange_n(&g_qr_cleanup_running, &expected, 1, 0,
                                    __ATOMIC_ACQ_REL, __ATOMIC_RELAXED)) {
        pthread_t th;
        if (pthread_create(&th, NULL, qr_cleanup_bg_thread, NULL) == 0) {
            pthread_detach(th);
        } else {
            __atomic_store_n(&g_qr_cleanup_running, 0, __ATOMIC_RELEASE);
        }
    }
    return JS_NewInt32(ctx, 0);
}

/* ---------------- 异步图片缓存 + WebP/GIF/HEIC 转 PNG（固定线程池） ---------------- */
#define DYIMG_CACHE_DIR "/tmp/dy_img"
#define DYIMG_MAX_KEY_LEN 48
#define DYIMG_MAX_URL_LEN 2048
#define DYIMG_MAX_BYTES (4 * 1024 * 1024)
#define DYIMG_PRUNE_KEEP 80
#define DYIMG_MAX_FILES 100
#define DYIMG_MAX_TOTAL_BYTES (16 * 1024 * 1024)
#define DYIMG_MAX_DONE_JOBS 64
#define DYIMG_WORKERS 2
#define DYIMG_MAX_QUEUE 96
#define DYIMG_FFMPEG_TIMEOUT_MS 6000LL
#define DYIMG_FFMPEG_PATH "/usr/bin/ffmpeg"
#define DYIMG_USER_AGENT "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
#define DYIMG_REFERER "Referer: https://www.douyin.com/"

struct dy_img_job {
    int id;
    int state;      /* 0=进行中/排队中, 1=完成 */
    int cancelled;  /* atomic: 1=已取消 */
    long long finishedAtMs;
    char key[DYIMG_MAX_KEY_LEN + 1];
    char *url;
    int ok;
    char path[128];
    char *errMsg;
    struct dy_img_job *next;
    struct dy_img_job *qnext;
};

struct dy_img_file_entry {
    char name[128];
    time_t mtime;
    long long size;
};

static struct dy_img_job *g_img_jobs = NULL;
static struct dy_img_job *g_img_q_head = NULL;
static struct dy_img_job *g_img_q_tail = NULL;
static int g_img_q_len = 0;
static int g_img_pool_started = 0;
static long long g_img_last_prune_ms = 0;
static pthread_mutex_t g_img_mu = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t g_img_cv = PTHREAD_COND_INITIALIZER;
static pthread_mutex_t g_img_conv_mu = PTHREAD_MUTEX_INITIALIZER;
static pthread_mutex_t g_img_prune_mu = PTHREAD_MUTEX_INITIALIZER;
static int g_img_next_id = 1;
static int g_img_writes_since_prune = 0;

static void img_job_free(struct dy_img_job *j) {
    if (!j) return;
    free(j->url);
    free(j->errMsg);
    free(j);
}

static void img_job_free_list(struct dy_img_job *list) {
    while (list) {
        struct dy_img_job *next = list->next;
        img_job_free(list);
        list = next;
    }
}

static struct dy_img_job *detach_stale_img_jobs_locked(long long nowMs, int force) {
    struct dy_img_job **pp = &g_img_jobs;
    struct dy_img_job *victims = NULL;
    int doneCount = 0;

    if (!force && nowMs > 0 && g_img_last_prune_ms > 0 &&
        (nowMs - g_img_last_prune_ms) < DYHTTP_PRUNE_INTERVAL_MS) {
        return NULL;
    }
    g_img_last_prune_ms = nowMs;

    while (*pp) {
        struct dy_img_job *j = *pp;
        if (j->state == 1 && nowMs > 0 && j->finishedAtMs > 0 &&
            (nowMs - j->finishedAtMs) > DYHTTP_JOB_TTL_MS) {
            *pp = j->next;
            j->next = victims;
            victims = j;
            continue;
        }
        if (j->state == 1) doneCount++;
        pp = &j->next;
    }

    while (doneCount > DYIMG_MAX_DONE_JOBS) {
        struct dy_img_job **oldestPP = NULL;
        long long oldestTs = 0;
        for (pp = &g_img_jobs; *pp; pp = &(*pp)->next) {
            struct dy_img_job *j = *pp;
            if (j->state != 1) continue;
            if (!oldestPP || j->finishedAtMs < oldestTs) {
                oldestPP = pp;
                oldestTs = j->finishedAtMs;
            }
        }
        if (!oldestPP) break;
        struct dy_img_job *victim = *oldestPP;
        *oldestPP = victim->next;
        victim->next = victims;
        victims = victim;
        doneCount--;
    }
    return victims;
}

static int is_valid_img_key(const char *key) {
    size_t n, i;
    if (!key) return 0;
    n = strlen(key);
    if (n < 1 || n > DYIMG_MAX_KEY_LEN) return 0;
    for (i = 0; i < n; i++) {
        unsigned char c = (unsigned char)key[i];
        if (!(isalnum(c) || c == '_' || c == '-')) return 0;
    }
    return 1;
}

static int is_valid_img_url(const char *url) {
    size_t n, i;
    if (!url) return 0;
    n = strlen(url);
    if (n > DYIMG_MAX_URL_LEN) return 0;
    if (strncmp(url, "https://", 8) == 0) {
        if (n <= 8) return 0;
    } else if (strncmp(url, "http://", 7) == 0) {
        if (n <= 7) return 0;
    } else {
        return 0;
    }
    for (i = 0; i < n; i++) {
        unsigned char c = (unsigned char)url[i];
        if (c < 0x20 || c == 0x7f) return 0;
    }
    return 1;
}

static int ensure_img_cache_dir(void) {
    struct stat st;
    if (mkdir(DYIMG_CACHE_DIR, 0700) != 0 && errno != EEXIST) {
        return -1;
    }
    if (lstat(DYIMG_CACHE_DIR, &st) != 0 || !S_ISDIR(st.st_mode)) {
        return -1;
    }
    return 0;
}

static int find_existing_img(const char *key, char *outPath, size_t outSize) {
    static const char *const EXTS[3] = { ".png", ".jpg", ".gif" };
    time_t now = time(NULL);
    int i;
    for (i = 0; i < 3; i++) {
        struct stat st;
        int n = snprintf(outPath, outSize, "%s/%s%s", DYIMG_CACHE_DIR, key, EXTS[i]);
        if (n > 0 && (size_t)n < outSize &&
            stat(outPath, &st) == 0 && S_ISREG(st.st_mode) && st.st_size > 0) {
            /* 节流刷新 mtime，使磁盘淘汰策略成为真正的 LRU */
            if (now > st.st_mtime && (now - st.st_mtime) > 60) {
                (void)utimensat(AT_FDCWD, outPath, NULL, 0);
            }
            return 1;
        }
    }
    outPath[0] = '\0';
    return 0;
}

static int img_entry_cmp_mtime(const void *a, const void *b) {
    const struct dy_img_file_entry *ea = (const struct dy_img_file_entry *)a;
    const struct dy_img_file_entry *eb = (const struct dy_img_file_entry *)b;
    if (ea->mtime < eb->mtime) return -1;
    if (ea->mtime > eb->mtime) return 1;
    return 0;
}

static int cleanup_image_cache_internal(int maxKeep, int removeAllTemps) {
    DIR *d;
    struct dirent *ent;
    struct dy_img_file_entry *entries = NULL;
    size_t count = 0, cap = 0;
    long long totalBytes = 0;
    int removed = 0;
    time_t now = time(NULL);

    pthread_mutex_lock(&g_img_prune_mu);
    d = opendir(DYIMG_CACHE_DIR);
    if (!d) {
        pthread_mutex_unlock(&g_img_prune_mu);
        return 0;
    }

    while ((ent = readdir(d)) != NULL) {
        const char *name = ent->d_name;
        char full[256];
        struct stat st;
        size_t nlen;

        if (strcmp(name, ".") == 0 || strcmp(name, "..") == 0) continue;
        nlen = strlen(name);
        if (nlen == 0 || nlen >= sizeof(entries[0].name)) continue;
        if (snprintf(full, sizeof(full), "%s/%s", DYIMG_CACHE_DIR, name) >= (int)sizeof(full)) continue;
        if (lstat(full, &st) != 0 || !S_ISREG(st.st_mode)) continue;

        if (name[0] == '.') {
            if (removeAllTemps || (now > st.st_mtime && (now - st.st_mtime) > 120)) {
                if (unlink(full) == 0) removed++;
            }
            continue;
        }

        if (count >= cap) {
            size_t newCap = cap ? cap * 2 : 64;
            struct dy_img_file_entry *p = (struct dy_img_file_entry *)realloc(
                entries, newCap * sizeof(struct dy_img_file_entry));
            if (!p) break;
            entries = p;
            cap = newCap;
        }
        memcpy(entries[count].name, name, nlen + 1);
        entries[count].mtime = st.st_mtime;
        entries[count].size = (long long)st.st_size;
        totalBytes += (long long)st.st_size;
        count++;
    }
    closedir(d);

    if (maxKeep >= 0 && (count > (size_t)maxKeep || (maxKeep > 0 && totalBytes > DYIMG_MAX_TOTAL_BYTES))) {
        size_t i = 0;
        if (maxKeep > 0) {
            qsort(entries, count, sizeof(struct dy_img_file_entry), img_entry_cmp_mtime);
        }
        while (i < count && ((count - i) > (size_t)maxKeep || (maxKeep > 0 && totalBytes > DYIMG_MAX_TOTAL_BYTES))) {
            char full[256];
            if (snprintf(full, sizeof(full), "%s/%s", DYIMG_CACHE_DIR, entries[i].name) < (int)sizeof(full)) {
                if (unlink(full) == 0) removed++;
            }
            totalBytes -= entries[i].size;
            i++;
        }
    }

    free(entries);
    pthread_mutex_unlock(&g_img_prune_mu);
    return removed;
}

static size_t img_write_cb(char *ptr, size_t size, size_t nmemb, void *userdata) {
    struct resp_buf *b = (struct resp_buf *)userdata;
    size_t n;
    if (size != 0 && nmemb > ((size_t)-1) / size) return 0;
    n = size * nmemb;
    if (n > DYIMG_MAX_BYTES || b->len > DYIMG_MAX_BYTES - n) return 0; /* 4MB 硬上限 */
    if (b->len + n > b->cap) {
        size_t cap = b->cap ? b->cap : 8192;
        while (cap < b->len + n) {
            if (cap >= DYIMG_MAX_BYTES) {
                cap = DYIMG_MAX_BYTES;
                break;
            }
            cap = cap > (DYIMG_MAX_BYTES / 2) ? DYIMG_MAX_BYTES : (cap * 2);
        }
        char *p = (char *)realloc(b->data, cap);
        if (!p) return 0;
        b->data = p;
        b->cap = cap;
    }
    memcpy(b->data + b->len, ptr, n);
    b->len += n;
    return n;
}

static int img_xfer_progress_cb(void *clientp, long long dltotal, long long dlnow,
                                long long ultotal, long long ulnow) {
    struct dy_img_job *j = (struct dy_img_job *)clientp;
    (void)dltotal;
    (void)dlnow;
    (void)ultotal;
    (void)ulnow;
    if (j && __atomic_load_n(&j->cancelled, __ATOMIC_RELAXED)) {
        return 1;
    }
    return 0;
}

static int write_all_file(const char *path, const unsigned char *data, size_t len) {
    int fd;
    size_t written = 0;
    fd = open(path, O_WRONLY | O_CREAT | O_TRUNC | O_CLOEXEC | O_NOFOLLOW, 0600);
    if (fd < 0) return -1;
    while (written < len) {
        ssize_t w = write(fd, data + written, len - written);
        if (w < 0) {
            if (errno == EINTR) continue;
            break;
        }
        if (w == 0) break;
        written += (size_t)w;
    }
    if (close(fd) != 0 || written != len) {
        unlink(path);
        return -1;
    }
    return 0;
}

static int write_file_atomic(const char *partPath, const char *finalPath,
                             const unsigned char *data, size_t len) {
    if (write_all_file(partPath, data, len) != 0) return -1;
    if (rename(partPath, finalPath) != 0) {
        unlink(partPath);
        return -1;
    }
    return 0;
}

static int has_valid_png_header(const char *path) {
    static const unsigned char PNG_SIG[8] = {0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    unsigned char hdr[8];
    int fd = open(path, O_RDONLY | O_CLOEXEC | O_NOFOLLOW);
    ssize_t n;
    if (fd < 0) return 0;
    n = read(fd, hdr, sizeof(hdr));
    close(fd);
    return (n == 8 && memcmp(hdr, PNG_SIG, 8) == 0);
}

static unsigned int read_u32_le(const unsigned char *p) {
    return (unsigned int)p[0] |
           ((unsigned int)p[1] << 8) |
           ((unsigned int)p[2] << 16) |
           ((unsigned int)p[3] << 24);
}

static void write_u32_le(unsigned char *p, unsigned int v) {
    p[0] = (unsigned char)(v & 0xFFu);
    p[1] = (unsigned char)((v >> 8) & 0xFFu);
    p[2] = (unsigned char)((v >> 16) & 0xFFu);
    p[3] = (unsigned char)((v >> 24) & 0xFFu);
}

/*
 * FFmpeg 4.4's built-in webp decoder cannot decode animated WebP (VP8X+ANIM+ANMF).
 * When given an animated WebP, extract the first ANMF frame's (optional ALPH +)
 * VP8/VP8L chunk into a valid single-frame RIFF WEBP buffer.
 * Returns 1 if extracted (*outBuf must be free()'d), 0 otherwise.
 */
static int extract_webp_first_frame(const unsigned char *data, size_t len,
                                    unsigned char **outBuf, size_t *outLen) {
    size_t pos = 12;
    const unsigned char *anmf = NULL;
    size_t anmfSize = 0;
    const unsigned char *alphData = NULL;
    size_t alphSize = 0;
    const unsigned char *vp8CC = NULL;
    const unsigned char *vp8Data = NULL;
    size_t vp8Size = 0;
    size_t sub = 16;
    size_t vp8Pad, alphPad, bodyLen, totalLen, off;
    int withAlpha;
    unsigned char *buf;

    *outBuf = NULL;
    *outLen = 0;
    if (!data || len < 20) return 0;
    if (memcmp(data, "RIFF", 4) != 0 || memcmp(data + 8, "WEBP", 4) != 0) return 0;

    while (pos + 8 <= len) {
        const unsigned char *cc = data + pos;
        unsigned int csz = read_u32_le(data + pos + 4);
        size_t payload = pos + 8;
        size_t padded;
        if ((size_t)csz > len - payload) break;
        if (memcmp(cc, "VP8 ", 4) == 0 || memcmp(cc, "VP8L", 4) == 0) {
            return 0; /* Already a still WebP */
        }
        if (!anmf && memcmp(cc, "ANMF", 4) == 0 && csz >= 24) {
            anmf = data + payload;
            anmfSize = (size_t)csz;
        }
        padded = (size_t)csz + ((size_t)csz & 1u);
        if (padded > len - payload) break;
        pos = payload + padded;
    }
    if (!anmf || anmfSize < 24) return 0;

    while (sub + 8 <= anmfSize) {
        const unsigned char *scc = anmf + sub;
        unsigned int scsz = read_u32_le(anmf + sub + 4);
        size_t spayload = sub + 8;
        size_t spadded;
        if ((size_t)scsz > anmfSize - spayload) break;
        if (memcmp(scc, "ALPH", 4) == 0 && !alphData) {
            alphData = anmf + spayload;
            alphSize = (size_t)scsz;
        } else if ((memcmp(scc, "VP8 ", 4) == 0 || memcmp(scc, "VP8L", 4) == 0) && !vp8Data) {
            vp8CC = scc;
            vp8Data = anmf + spayload;
            vp8Size = (size_t)scsz;
        }
        spadded = (size_t)scsz + ((size_t)scsz & 1u);
        if (spadded > anmfSize - spayload) break;
        sub = spayload + spadded;
    }
    if (!vp8Data || vp8Size == 0 || !vp8CC) return 0;

    vp8Pad = vp8Size & 1u;
    withAlpha = (alphData != NULL && alphSize > 0 && memcmp(vp8CC, "VP8 ", 4) == 0);
    alphPad = withAlpha ? (alphSize & 1u) : 0;
    bodyLen = 4 + (withAlpha ? (18 + 8 + alphSize + alphPad) : 0) + 8 + vp8Size + vp8Pad;
    if (bodyLen > DYIMG_MAX_BYTES) return 0;
    totalLen = 8 + bodyLen;
    buf = (unsigned char *)malloc(totalLen);
    if (!buf) return 0;

    off = 0;
    memcpy(buf + off, "RIFF", 4); off += 4;
    write_u32_le(buf + off, (unsigned int)bodyLen); off += 4;
    memcpy(buf + off, "WEBP", 4); off += 4;
    if (withAlpha) {
        memcpy(buf + off, "VP8X", 4); off += 4;
        write_u32_le(buf + off, 10u); off += 4;
        buf[off++] = 0x10; /* Alpha flag */
        buf[off++] = 0;
        buf[off++] = 0;
        buf[off++] = 0;
        memcpy(buf + off, anmf + 6, 6); off += 6; /* Frame width-1 / height-1 */

        memcpy(buf + off, "ALPH", 4); off += 4;
        write_u32_le(buf + off, (unsigned int)alphSize); off += 4;
        memcpy(buf + off, alphData, alphSize); off += alphSize;
        if (alphPad) buf[off++] = 0;
    }
    memcpy(buf + off, vp8CC, 4); off += 4;
    write_u32_le(buf + off, (unsigned int)vp8Size); off += 4;
    memcpy(buf + off, vp8Data, vp8Size); off += vp8Size;
    if (vp8Pad) buf[off++] = 0;

    *outBuf = buf;
    *outLen = totalLen;
    return 1;
}

static int convert_via_ffmpeg_to_png(struct dy_img_job *j, const char *rawExt,
                                     const unsigned char *data, size_t len,
                                     char *outPath, size_t outSize, const char **errOut) {
    char rawPath[128];
    char partPng[128];
    char finalPng[128];
    struct stat st;
    int pfd[2] = {-1, -1};
    pid_t pid;
    int wstatus = 0;
    char ch = 0;
    int ok = 0;
    int timedOut = 0;
    long long deadlineMs;
    const unsigned char *writeData = data;
    size_t writeLen = len;
    unsigned char *extracted = NULL;
    size_t extractedLen = 0;

    snprintf(rawPath, sizeof(rawPath), "%s/.%s%s", DYIMG_CACHE_DIR, j->key, rawExt ? rawExt : ".raw");
    snprintf(partPng, sizeof(partPng), "%s/.%s.part.png", DYIMG_CACHE_DIR, j->key);
    snprintf(finalPng, sizeof(finalPng), "%s/%s.png", DYIMG_CACHE_DIR, j->key);

    if (rawExt && strcmp(rawExt, ".webp") == 0) {
        if (extract_webp_first_frame(data, len, &extracted, &extractedLen) && extracted) {
            writeData = extracted;
            writeLen = extractedLen;
        }
    }

    pthread_mutex_lock(&g_img_conv_mu);

    /* 双重检查：并发同 key 可能已转换完成 */
    if (stat(finalPng, &st) == 0 && S_ISREG(st.st_mode) && st.st_size > 8) {
        pthread_mutex_unlock(&g_img_conv_mu);
        free(extracted);
        snprintf(outPath, outSize, "%s", finalPng);
        return 0;
    }

    if (__atomic_load_n(&j->cancelled, __ATOMIC_RELAXED)) {
        pthread_mutex_unlock(&g_img_conv_mu);
        free(extracted);
        *errOut = "cancelled";
        return -1;
    }

    if (write_all_file(rawPath, writeData, writeLen) != 0) {
        pthread_mutex_unlock(&g_img_conv_mu);
        free(extracted);
        *errOut = "write raw img failed";
        return -1;
    }
    free(extracted);
    unlink(partPng);

    /* 使用 pipe EOF + poll 超时等待子进程结束：宿主 /usr/bin/miniapp 将 SIGCHLD 设为 SIG_IGN，
     * waitpid 会直接返回 -1/ECHILD；子进程退出时内核关闭写端，poll/read 返回 EOF。
     * 带 6s 硬超时防止异常图片把 g_img_conv_mu 永久死锁。 */
    if (pipe(pfd) != 0) {
        unlink(rawPath);
        pthread_mutex_unlock(&g_img_conv_mu);
        *errOut = "pipe failed";
        return -1;
    }
    fcntl(pfd[0], F_SETFD, FD_CLOEXEC);
    fcntl(pfd[1], F_SETFD, FD_CLOEXEC);

    pid = fork();
    if (pid < 0) {
        close(pfd[0]);
        close(pfd[1]);
        unlink(rawPath);
        pthread_mutex_unlock(&g_img_conv_mu);
        *errOut = "fork failed";
        return -1;
    }
    if (pid == 0) {
        int devnull = open("/dev/null", O_RDWR);
        int fd;
        close(pfd[0]);
        if (devnull >= 0) {
            dup2(devnull, STDIN_FILENO);
            dup2(devnull, STDOUT_FILENO);
            dup2(devnull, STDERR_FILENO);
            if (devnull > STDERR_FILENO) close(devnull);
        } else {
            close(STDIN_FILENO);
            close(STDOUT_FILENO);
            close(STDERR_FILENO);
        }
        for (fd = 3; fd < 256; fd++) {
            if (fd != pfd[1]) close(fd);
        }
        execl(DYIMG_FFMPEG_PATH, "ffmpeg",
              "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
              "-i", rawPath, "-vframes", "1",
              "-vf", "scale='min(280,iw)':'min(280,ih)':force_original_aspect_ratio=decrease",
              partPng, (char *)NULL);
        _exit(127);
    }

    close(pfd[1]);
    deadlineMs = mono_now_ms() + DYIMG_FFMPEG_TIMEOUT_MS;
    for (;;) {
        struct pollfd fds;
        long long rem;
        int waitMs;
        int pr;

        if (__atomic_load_n(&j->cancelled, __ATOMIC_RELAXED)) {
            timedOut = 1;
            kill(pid, SIGKILL);
            break;
        }
        rem = deadlineMs - mono_now_ms();
        if (rem <= 0) {
            timedOut = 1;
            kill(pid, SIGKILL);
            break;
        }
        waitMs = rem > 250 ? 250 : (int)rem;
        fds.fd = pfd[0];
        fds.events = POLLIN | POLLHUP | POLLERR;
        fds.revents = 0;
        pr = poll(&fds, 1, waitMs);
        if (pr < 0) {
            if (errno == EINTR) continue;
            break;
        }
        if (pr == 0) continue;
        if (fds.revents & (POLLIN | POLLHUP | POLLERR | POLLNVAL)) {
            ssize_t rn = read(pfd[0], &ch, 1);
            if (rn <= 0) break;
        }
    }
    close(pfd[0]);

    /* 若宿主未设 SIG_IGN，则顺手回收僵尸进程；ECHILD 说明已被内核自动回收 */
    while (waitpid(pid, &wstatus, WNOHANG) < 0 && errno == EINTR) {
    }

    unlink(rawPath);

    if (!timedOut && stat(partPng, &st) == 0 && S_ISREG(st.st_mode) && st.st_size >= 16 && has_valid_png_header(partPng)) {
        if (rename(partPng, finalPng) == 0) {
            ok = 1;
        } else {
            *errOut = "rename png failed";
        }
    } else {
        *errOut = timedOut ? "ffmpeg convert timeout" : "ffmpeg convert failed";
    }

    if (!ok) {
        unlink(partPng);
    }
    pthread_mutex_unlock(&g_img_conv_mu);

    if (ok) {
        snprintf(outPath, outSize, "%s", finalPng);
        return 0;
    }
    return -1;
}

static void img_job_run(CURL *h, struct dy_img_job *j) {
    char existing[128];
    CURL_slist *hdrs = NULL;
    struct resp_buf buf;
    int code;
    long status = 0;
    const unsigned char *d;
    char partPath[128];
    char finalPath[128];
    const char *ext = NULL;
    const char *convErr = NULL;
    int shouldPrune = 0;

    memset(&buf, 0, sizeof(buf));

    if (__atomic_load_n(&j->cancelled, __ATOMIC_RELAXED)) {
        j->ok = 0;
        j->errMsg = dup_str("cancelled");
        return;
    }

    if (ensure_img_cache_dir() != 0) {
        j->ok = 0;
        j->errMsg = dup_str("cache dir unavailable");
        return;
    }

    if (find_existing_img(j->key, existing, sizeof(existing))) {
        j->ok = 1;
        snprintf(j->path, sizeof(j->path), "%s", existing);
        return;
    }

    if (!h) {
        j->ok = 0;
        j->errMsg = dup_str("curl handle unavailable");
        return;
    }

    curl_easy_reset(h);
    if (g_curl_share) {
        curl_easy_setopt(h, CURLOPT_SHARE, g_curl_share);
    }

    hdrs = curl_slist_append(hdrs, DYIMG_USER_AGENT);
    hdrs = curl_slist_append(hdrs, DYIMG_REFERER);

    curl_easy_setopt(h, CURLOPT_URL, j->url);
    if (hdrs) curl_easy_setopt(h, CURLOPT_HTTPHEADER, hdrs);
    curl_easy_setopt(h, CURLOPT_HTTPGET, 1L);
    curl_easy_setopt(h, CURLOPT_WRITEFUNCTION, img_write_cb);
    curl_easy_setopt(h, CURLOPT_WRITEDATA, &buf);
    curl_easy_setopt(h, CURLOPT_NOPROGRESS, 0L);
    curl_easy_setopt(h, CURLOPT_XFERINFOFUNCTION, img_xfer_progress_cb);
    curl_easy_setopt(h, CURLOPT_XFERINFODATA, j);
    curl_easy_setopt(h, CURLOPT_TIMEOUT_MS, 10000L);
    curl_easy_setopt(h, CURLOPT_CONNECTTIMEOUT_MS, 6000L);
    curl_easy_setopt(h, CURLOPT_FOLLOWLOCATION, 0L);
    curl_easy_setopt(h, CURLOPT_MAXREDIRS, 0L);
    curl_easy_setopt(h, CURLOPT_NOSIGNAL, 1L);
    curl_easy_setopt(h, CURLOPT_SSL_VERIFYPEER, 1L);
    curl_easy_setopt(h, CURLOPT_SSL_VERIFYHOST, 2L);

    code = curl_easy_perform(h);
    if (code == 0) {
        curl_easy_getinfo(h, CURLINFO_RESPONSE_CODE, &status);
    }
    if (hdrs) curl_slist_free_all(hdrs);

    if (code != 0) {
        char tmp[160];
        const char *msg = curl_easy_strerror(code);
        snprintf(tmp, sizeof(tmp), "curl#%d: %s", code, msg ? msg : "unknown");
        j->ok = 0;
        j->errMsg = dup_str(tmp);
        free(buf.data);
        return;
    }
    if (status < 200 || status >= 300) {
        char tmp[64];
        snprintf(tmp, sizeof(tmp), "http %ld", status);
        j->ok = 0;
        j->errMsg = dup_str(tmp);
        free(buf.data);
        return;
    }
    if (!buf.data || buf.len < 12) {
        j->ok = 0;
        j->errMsg = dup_str("empty image data");
        free(buf.data);
        return;
    }

    d = (const unsigned char *)buf.data;
    if (d[0] == 0x89 && d[1] == 0x50 && d[2] == 0x4E && d[3] == 0x47 &&
        d[4] == 0x0D && d[5] == 0x0A && d[6] == 0x1A && d[7] == 0x0A) {
        ext = ".png";
    } else if (d[0] == 0xFF && d[1] == 0xD8 && d[2] == 0xFF) {
        ext = ".jpg";
    } else if (d[0] == 0x47 && d[1] == 0x49 && d[2] == 0x46 && d[3] == 0x38) {
        /* Prefer PNG first frame via ffmpeg so animated GIF stickers always render on Falcon */
        if (convert_via_ffmpeg_to_png(j, ".gif", d, buf.len, finalPath, sizeof(finalPath), &convErr) == 0) {
            j->ok = 1;
            snprintf(j->path, sizeof(j->path), "%s", finalPath);
            free(buf.data);
            pthread_mutex_lock(&g_img_mu);
            g_img_writes_since_prune++;
            shouldPrune = (g_img_writes_since_prune >= 20);
            if (shouldPrune) g_img_writes_since_prune = 0;
            pthread_mutex_unlock(&g_img_mu);
            if (shouldPrune) cleanup_image_cache_internal(DYIMG_MAX_FILES, 0);
            return;
        }
        ext = ".gif";
    } else if ((d[0] == 0x52 && d[1] == 0x49 && d[2] == 0x46 && d[3] == 0x46 &&
                d[8] == 0x57 && d[9] == 0x45 && d[10] == 0x42 && d[11] == 0x50) ||
               (d[4] == 'f' && d[5] == 't' && d[6] == 'y' && d[7] == 'p')) {
        const char *rawExt = (d[0] == 0x52) ? ".webp" : ".heic";
        if (convert_via_ffmpeg_to_png(j, rawExt, d, buf.len, finalPath, sizeof(finalPath), &convErr) == 0) {
            j->ok = 1;
            snprintf(j->path, sizeof(j->path), "%s", finalPath);
            shouldPrune = 1;
        } else {
            j->ok = 0;
            j->errMsg = dup_str(convErr ? convErr : "image convert failed");
        }
        free(buf.data);
        if (shouldPrune) {
            pthread_mutex_lock(&g_img_mu);
            g_img_writes_since_prune++;
            shouldPrune = (g_img_writes_since_prune >= 20);
            if (shouldPrune) g_img_writes_since_prune = 0;
            pthread_mutex_unlock(&g_img_mu);
            if (shouldPrune) cleanup_image_cache_internal(DYIMG_MAX_FILES, 0);
        }
        return;
    } else {
        j->ok = 0;
        j->errMsg = dup_str("unsupported image format");
        free(buf.data);
        return;
    }

    snprintf(partPath, sizeof(partPath), "%s/.%s.%d.part", DYIMG_CACHE_DIR, j->key, j->id);
    snprintf(finalPath, sizeof(finalPath), "%s/%s%s", DYIMG_CACHE_DIR, j->key, ext);
    if (write_file_atomic(partPath, finalPath, d, buf.len) == 0) {
        j->ok = 1;
        snprintf(j->path, sizeof(j->path), "%s", finalPath);
        shouldPrune = 1;
    } else {
        j->ok = 0;
        j->errMsg = dup_str("write image failed");
    }
    free(buf.data);

    if (shouldPrune) {
        pthread_mutex_lock(&g_img_mu);
        g_img_writes_since_prune++;
        shouldPrune = (g_img_writes_since_prune >= 20);
        if (shouldPrune) g_img_writes_since_prune = 0;
        pthread_mutex_unlock(&g_img_mu);
        if (shouldPrune) cleanup_image_cache_internal(DYIMG_MAX_FILES, 0);
    }
}

static void *img_worker_main(void *arg) {
    CURL *h = NULL;
    (void)arg;
    ensure_curl_global();
    h = curl_easy_init();

    for (;;) {
        struct dy_img_job *j = NULL;
        struct dy_img_job *victims = NULL;
        int isCancelled = 0;

        pthread_mutex_lock(&g_img_mu);
        while (!g_img_q_head) {
            pthread_cond_wait(&g_img_cv, &g_img_mu);
        }
        j = g_img_q_head;
        g_img_q_head = j->qnext;
        if (!g_img_q_head) g_img_q_tail = NULL;
        j->qnext = NULL;
        if (g_img_q_len > 0) g_img_q_len--;
        isCancelled = __atomic_load_n(&j->cancelled, __ATOMIC_RELAXED);
        pthread_mutex_unlock(&g_img_mu);

        if (!isCancelled) {
            if (!h) h = curl_easy_init();
            img_job_run(h, j);
        }

        pthread_mutex_lock(&g_img_mu);
        j->state = 1;
        j->finishedAtMs = mono_now_ms();
        if (__atomic_load_n(&j->cancelled, __ATOMIC_RELAXED)) {
            struct dy_img_job **pp = &g_img_jobs;
            while (*pp && *pp != j) pp = &(*pp)->next;
            if (*pp == j) *pp = j->next;
            pthread_mutex_unlock(&g_img_mu);
            img_job_free(j);
            continue;
        }
        victims = detach_stale_img_jobs_locked(j->finishedAtMs, 1);
        pthread_mutex_unlock(&g_img_mu);
        img_job_free_list(victims);
    }
    if (h) curl_easy_cleanup(h);
    return NULL;
}

static int ensure_img_pool_locked(void) {
    int i;
    int started = 0;
    if (g_img_pool_started) return 0;
    for (i = 0; i < DYIMG_WORKERS; i++) {
        pthread_t th;
        if (pthread_create(&th, NULL, img_worker_main, NULL) == 0) {
            pthread_detach(th);
            started++;
        }
    }
    if (started > 0) {
        g_img_pool_started = 1;
        return 0;
    }
    return -1;
}

/* startCacheImage(url, cacheKey) -> id (>0) or 0 on error */
static JSValue js_start_cache_image(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    const char *url = NULL;
    const char *key = NULL;
    struct dy_img_job *j = NULL;
    struct dy_img_job *victims = NULL;

    (void)this_val;
    if (argc < 2) return JS_NewInt32(ctx, 0);
    url = JS_ToCString(ctx, argv[0]);
    key = JS_ToCString(ctx, argv[1]);
    if (!url || !key || !is_valid_img_url(url) || !is_valid_img_key(key)) {
        if (url) JS_FreeCString(ctx, url);
        if (key) JS_FreeCString(ctx, key);
        return JS_NewInt32(ctx, 0);
    }

    j = (struct dy_img_job *)calloc(1, sizeof(struct dy_img_job));
    if (!j) {
        JS_FreeCString(ctx, url);
        JS_FreeCString(ctx, key);
        return JS_NewInt32(ctx, 0);
    }
    j->url = dup_str(url);
    snprintf(j->key, sizeof(j->key), "%s", key);
    JS_FreeCString(ctx, url);
    JS_FreeCString(ctx, key);
    if (!j->url) {
        img_job_free(j);
        return JS_NewInt32(ctx, 0);
    }

    ensure_curl_global();

    pthread_mutex_lock(&g_img_mu);
    if (g_img_q_len >= DYIMG_MAX_QUEUE || ensure_img_pool_locked() != 0) {
        pthread_mutex_unlock(&g_img_mu);
        img_job_free(j);
        return JS_NewInt32(ctx, 0);
    }
    victims = detach_stale_img_jobs_locked(mono_now_ms(), 0);
    j->id = g_img_next_id++;
    j->next = g_img_jobs;
    g_img_jobs = j;
    j->qnext = NULL;
    if (g_img_q_tail) {
        g_img_q_tail->qnext = j;
        g_img_q_tail = j;
    } else {
        g_img_q_head = g_img_q_tail = j;
    }
    g_img_q_len++;
    pthread_cond_signal(&g_img_cv);
    pthread_mutex_unlock(&g_img_mu);

    img_job_free_list(victims);
    return JS_NewInt32(ctx, j->id);
}

/* takeCacheImage(id) -> null | { ok: bool, path: string, error: string|null } */
static JSValue js_take_cache_image(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    int id = 0;
    struct dy_img_job **pp;
    struct dy_img_job *j;
    JSValue obj;

    (void)this_val;
    if (argc < 1) return JS_NULL;
    JS_ToInt32(ctx, &id, argv[0]);
    if (id <= 0) return JS_NULL;

    pthread_mutex_lock(&g_img_mu);
    pp = &g_img_jobs;
    while (*pp && (*pp)->id != id) pp = &(*pp)->next;
    j = *pp;
    if (!j || j->state != 1) {
        pthread_mutex_unlock(&g_img_mu);
        return JS_NULL;
    }
    *pp = j->next;
    pthread_mutex_unlock(&g_img_mu);

    obj = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx, obj, "ok", JS_NewBool(ctx, j->ok));
    JS_SetPropertyStr(ctx, obj, "path", JS_NewString(ctx, j->ok ? j->path : ""));
    if (j->errMsg) JS_SetPropertyStr(ctx, obj, "error", JS_NewString(ctx, j->errMsg));
    else JS_SetPropertyStr(ctx, obj, "error", JS_NULL);

    img_job_free(j);
    return obj;
}

static JSValue js_cancel_cache_image(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    int id = 0;
    struct dy_img_job **pp;
    (void)this_val;
    if (argc < 1) return JS_NewBool(ctx, 0);
    JS_ToInt32(ctx, &id, argv[0]);
    if (id <= 0) return JS_NewBool(ctx, 0);
    pthread_mutex_lock(&g_img_mu);
    pp = &g_img_jobs;
    while (*pp && (*pp)->id != id) pp = &(*pp)->next;
    if (*pp) {
        struct dy_img_job *j = *pp;
        if (j->state == 1) {
            *pp = j->next;
            pthread_mutex_unlock(&g_img_mu);
            img_job_free(j);
            return JS_NewBool(ctx, 1);
        }
        __atomic_store_n(&j->cancelled, 1, __ATOMIC_RELAXED);
        pthread_mutex_unlock(&g_img_mu);
        return JS_NewBool(ctx, 1);
    }
    pthread_mutex_unlock(&g_img_mu);
    return JS_NewBool(ctx, 0);
}

static JSValue js_cancel_all_images(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    struct dy_img_job **pp;
    struct dy_img_job *victims = NULL;
    (void)this_val;
    (void)argc;
    (void)argv;
    pthread_mutex_lock(&g_img_mu);
    pp = &g_img_jobs;
    while (*pp) {
        struct dy_img_job *j = *pp;
        if (j->state == 1) {
            *pp = j->next;
            j->next = victims;
            victims = j;
        } else {
            __atomic_store_n(&j->cancelled, 1, __ATOMIC_RELAXED);
            pp = &j->next;
        }
    }
    pthread_mutex_unlock(&g_img_mu);
    img_job_free_list(victims);
    return JS_UNDEFINED;
}

static int g_img_cleanup_running = 0;

static void *img_cleanup_bg_thread(void *arg) {
    int maxKeep = (int)(intptr_t)arg;
    cleanup_image_cache_internal(maxKeep, 0);
    __atomic_store_n(&g_img_cleanup_running, 0, __ATOMIC_RELEASE);
    return NULL;
}

static JSValue js_cleanup_image_cache(JSContext *ctx, JSValueConst this_val, int argc, JSValueConst *argv) {
    int maxKeep = DYIMG_PRUNE_KEEP;
    int expected = 0;
    (void)this_val;
    if (argc >= 1 && !JS_IsUndefined(argv[0]) && !JS_IsNull(argv[0])) {
        if (JS_ToInt32(ctx, &maxKeep, argv[0]) != 0 || maxKeep < 0) {
            maxKeep = DYIMG_PRUNE_KEEP;
        }
    }
    if (__atomic_compare_exchange_n(&g_img_cleanup_running, &expected, 1, 0,
                                    __ATOMIC_ACQ_REL, __ATOMIC_RELAXED)) {
        pthread_t th;
        if (pthread_create(&th, NULL, img_cleanup_bg_thread, (void *)(intptr_t)maxKeep) == 0) {
            pthread_detach(th);
        } else {
            __atomic_store_n(&g_img_cleanup_running, 0, __ATOMIC_RELEASE);
        }
    }
    return JS_NewInt32(ctx, 0);
}

static void *startup_cleanup_thread(void *arg) {
    (void)arg;
    cleanup_qr_files_internal();
    cleanup_image_cache_internal(DYIMG_PRUNE_KEEP, 1);
    return NULL;
}

/* ---------------- 模块注册 ---------------- */
static int dyhttp_module_init(JSContext *ctx, JSModuleDef *m) {
    JSValue def = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx, def, "startRequest", JS_NewCFunction(ctx, js_start_request, "startRequest", 7));
    JS_SetPropertyStr(ctx, def, "takeResult", JS_NewCFunction(ctx, js_take_result, "takeResult", 1));
    JS_SetPropertyStr(ctx, def, "cancel", JS_NewCFunction(ctx, js_cancel, "cancel", 1));
    JS_SetPropertyStr(ctx, def, "cancelAll", JS_NewCFunction(ctx, js_cancel_all, "cancelAll", 0));
    JS_SetPropertyStr(ctx, def, "writeQrPng", JS_NewCFunction(ctx, js_write_qr_png, "writeQrPng", 2));
    JS_SetPropertyStr(ctx, def, "cleanupQrFiles", JS_NewCFunction(ctx, js_cleanup_qr_files, "cleanupQrFiles", 0));
    JS_SetPropertyStr(ctx, def, "startCacheImage", JS_NewCFunction(ctx, js_start_cache_image, "startCacheImage", 2));
    JS_SetPropertyStr(ctx, def, "takeCacheImage", JS_NewCFunction(ctx, js_take_cache_image, "takeCacheImage", 1));
    JS_SetPropertyStr(ctx, def, "cancelCacheImage", JS_NewCFunction(ctx, js_cancel_cache_image, "cancelCacheImage", 1));
    JS_SetPropertyStr(ctx, def, "cancelAllImages", JS_NewCFunction(ctx, js_cancel_all_images, "cancelAllImages", 0));
    JS_SetPropertyStr(ctx, def, "cleanupImageCache", JS_NewCFunction(ctx, js_cleanup_image_cache, "cleanupImageCache", 0));

    JS_SetModuleExport(ctx, m, "default", def);
    JS_SetModuleExport(ctx, m, "startRequest", JS_NewCFunction(ctx, js_start_request, "startRequest", 7));
    JS_SetModuleExport(ctx, m, "takeResult", JS_NewCFunction(ctx, js_take_result, "takeResult", 1));
    JS_SetModuleExport(ctx, m, "cancel", JS_NewCFunction(ctx, js_cancel, "cancel", 1));
    JS_SetModuleExport(ctx, m, "cancelAll", JS_NewCFunction(ctx, js_cancel_all, "cancelAll", 0));
    JS_SetModuleExport(ctx, m, "writeQrPng", JS_NewCFunction(ctx, js_write_qr_png, "writeQrPng", 2));
    JS_SetModuleExport(ctx, m, "cleanupQrFiles", JS_NewCFunction(ctx, js_cleanup_qr_files, "cleanupQrFiles", 0));
    JS_SetModuleExport(ctx, m, "startCacheImage", JS_NewCFunction(ctx, js_start_cache_image, "startCacheImage", 2));
    JS_SetModuleExport(ctx, m, "takeCacheImage", JS_NewCFunction(ctx, js_take_cache_image, "takeCacheImage", 1));
    JS_SetModuleExport(ctx, m, "cancelCacheImage", JS_NewCFunction(ctx, js_cancel_cache_image, "cancelCacheImage", 1));
    JS_SetModuleExport(ctx, m, "cancelAllImages", JS_NewCFunction(ctx, js_cancel_all_images, "cancelAllImages", 0));
    JS_SetModuleExport(ctx, m, "cleanupImageCache", JS_NewCFunction(ctx, js_cleanup_image_cache, "cleanupImageCache", 0));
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
        JS_AddModuleExport(ctx, m, "startCacheImage");
        JS_AddModuleExport(ctx, m, "takeCacheImage");
        JS_AddModuleExport(ctx, m, "cancelCacheImage");
        JS_AddModuleExport(ctx, m, "cancelAllImages");
        JS_AddModuleExport(ctx, m, "cleanupImageCache");
        return m;
    }
    return NULL;
}

extern void registerCModuleLoader(const char *moduleName, LoadCModuleFunction loader);

JQUICK_EXPORT void custom_init_jsapis(void) {
    pthread_t th;
    ensure_curl_global();
    if (pthread_create(&th, NULL, startup_cleanup_thread, NULL) == 0) {
        pthread_detach(th);
    }
    registerCModuleLoader("dyhttp", &dyhttp_module_load);
}
