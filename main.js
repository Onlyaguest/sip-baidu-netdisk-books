// sip-plugin/v2.2 catalog: baidu-netdisk-books
// 在 Sip 沙箱中对接百度网盘开放平台 xpan 接口，实现目录浏览、搜索与下载解析。

var API_BASE = "https://pan.baidu.com/rest/2.0/xpan";
var BAIDU_UA = { "User-Agent": "pan.baidu.com" };
var DEFAULT_FORMATS = ["txt", "epub", "mobi", "azw3", "azw", "fb2", "pdf", "cbz"];

function getToken(ctx) {
  var tok = (ctx && ctx.settings && ctx.settings.accessToken) ? String(ctx.settings.accessToken).trim() : "";
  if (!tok) {
    throw new Error("NOT_CONFIGURED: 请先在插件设置中填写百度网盘 Access Token");
  }
  return tok;
}

function getRootDir(ctx) {
  var raw = (ctx && ctx.settings && ctx.settings.rootDir) ? String(ctx.settings.rootDir).trim() : "/";
  if (!raw) return "/";
  if (raw.charAt(0) !== "/") raw = "/" + raw;
  if (raw.length > 1 && raw.charAt(raw.length - 1) === "/") raw = raw.slice(0, -1);
  return raw;
}

function getAllowedFormats(ctx) {
  var raw = (ctx && ctx.settings && ctx.settings.formats) ? String(ctx.settings.formats).trim() : "";
  if (!raw) return DEFAULT_FORMATS;
  var parts = raw.split(",");
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var f = parts[i].trim().toLowerCase().replace(/^\./, "");
    if (f) out.push(f);
  }
  return out.length ? out : DEFAULT_FORMATS;
}

function buildQuery(params) {
  var pairs = [];
  for (var k in params) {
    if (Object.prototype.hasOwnProperty.call(params, k) && params[k] !== undefined && params[k] !== null) {
      pairs.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])));
    }
  }
  return pairs.join("&");
}

function callXpan(endpoint, tok, params) {
  var q = {};
  for (var k in params) {
    if (Object.prototype.hasOwnProperty.call(params, k)) q[k] = params[k];
  }
  q.access_token = tok;

  var url = API_BASE + "/" + endpoint + "?" + buildQuery(q);
  var res = sip.http.fetch({
    url: url,
    method: "GET",
    headers: BAIDU_UA
  });

  if (!res || res.status < 200 || res.status >= 300) {
    throw new Error("UPSTREAM_ERROR: 百度网盘接口请求失败（HTTP " + (res ? res.status : "unknown") + "）");
  }

  var data = {};
  try {
    data = JSON.parse(res.body || "{}");
  } catch (_e) {
    throw new Error("UPSTREAM_ERROR: 百度网盘返回内容无法解析");
  }

  var errno = data.errno || 0;
  if (errno === -6 || errno === 111 || errno === 31045) {
    throw new Error("AUTH_EXPIRED: 百度网盘 Access Token 已过期或无效，请在设置中更新");
  }
  if (errno === 31034 || errno === -3) {
    throw new Error("RATE_LIMITED: 百度网盘接口触发限流，请稍后再试");
  }
  if (errno !== 0) {
    throw new Error("UPSTREAM_ERROR: 百度网盘返回错误（errno=" + errno + "）");
  }
  return data;
}

function extOf(name) {
  var s = String(name || "");
  var idx = s.lastIndexOf(".");
  if (idx <= 0 || idx === s.length - 1) return "";
  return s.slice(idx + 1).toLowerCase();
}

function titleOf(name) {
  var s = String(name || "");
  var idx = s.lastIndexOf(".");
  return idx > 0 ? s.slice(0, idx) : s;
}

function humanSize(bytes) {
  var n = Number(bytes || 0);
  if (!n || n < 0) return "0 B";
  var units = ["B", "KB", "MB", "GB"];
  var i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n = n / 1024;
    i++;
  }
  return (i === 0 ? Math.round(n) : n.toFixed(1)) + " " + units[i];
}

function formatDate(ts) {
  if (!ts) return "";
  var d = new Date(Number(ts) * 1000);
  if (isNaN(d.getTime())) return "";
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1);
  if (m.length < 2) m = "0" + m;
  var day = String(d.getDate());
  if (day.length < 2) day = "0" + day;
  return y + "-" + m + "-" + day;
}

function makeBreadcrumbs(path) {
  var clean = (!path || path === "/") ? "/" : String(path);
  var crumbs = [{ label: "网盘根目录", path: "/" }];
  if (clean === "/") return crumbs;
  var parts = clean.split("/");
  var acc = "";
  for (var i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    acc += "/" + parts[i];
    crumbs.push({ label: parts[i], path: acc });
  }
  return crumbs;
}

function mapFileToItem(f) {
  var name = String(f.server_filename || "未命名");
  if (Number(f.isdir) === 1) {
    return {
      id: String(f.path || "/"),
      name: name,
      title: name,
      kind: "folder",
      isFolder: true,
      path: String(f.path || "/"),
      subtitle: "文件夹",
      publishedAt: formatDate(f.server_mtime || f.local_mtime)
    };
  }
  var ext = extOf(name);
  var sizeStr = humanSize(f.size);
  var dateStr = formatDate(f.server_mtime || f.local_mtime);
  return {
    id: String(f.fs_id),
    name: name,
    title: titleOf(name),
    kind: "book",
    isFolder: false,
    path: String(f.path || ""),
    formats: ext ? [ext] : [],
    badge: ext ? ext.toUpperCase() : undefined,
    subtitle: (ext ? ext.toUpperCase() + " · " : "") + sizeStr,
    publishedAt: dateStr,
    meta: [
      { label: "格式", value: ext ? ext.toUpperCase() : "未知" },
      { label: "大小", value: sizeStr },
      { label: "路径", value: String(f.path || "") }
    ]
  };
}

function testConnection(ctx) {
  var tok = getToken(ctx);
  var info = callXpan("nas", tok, { method: "uinfo" });
  var name = info.baidu_name || info.netdisk_name || "百度网盘用户";
  return {
    ok: true,
    message: "已连接百度网盘（账号：" + name + "）"
  };
}

function catalogList(ctx, input) {
  var tok = getToken(ctx);
  var root = getRootDir(ctx);
  var path = (input && input.path) ? String(input.path).trim() : root;
  if (!path) path = root;
  var start = (input && input.cursor) ? parseInt(String(input.cursor), 10) : 0;
  if (isNaN(start) || start < 0) start = 0;
  var limit = 100;

  var data = callXpan("file", tok, {
    method: "list",
    dir: path,
    order: "time",
    desc: 1,
    start: start,
    limit: limit,
    web: "web"
  });

  var allowed = getAllowedFormats(ctx);
  var rawList = data.list || [];
  var items = [];
  for (var i = 0; i < rawList.length; i++) {
    var f = rawList[i];
    if (Number(f.isdir) === 1) {
      items.push(mapFileToItem(f));
    } else {
      var ext = extOf(f.server_filename);
      if (allowed.indexOf(ext) !== -1) {
        items.push(mapFileToItem(f));
      }
    }
  }

  var hasMore = rawList.length >= limit;
  var crumbs = makeBreadcrumbs(path);
  var title = crumbs[crumbs.length - 1].label;
  return {
    path: path,
    title: title,
    subtitle: "百度网盘电子书目录",
    breadcrumbs: crumbs,
    items: items,
    hasMore: hasMore,
    nextCursor: hasMore ? String(start + rawList.length) : undefined
  };
}

function catalogSearch(ctx, input) {
  var tok = getToken(ctx);
  var root = getRootDir(ctx);
  var query = (input && input.query) ? String(input.query).trim() : "";
  if (!query) {
    return catalogList(ctx, { path: root, cursor: input && input.cursor });
  }
  var page = 1;
  if (input && input.cursor) {
    var parsed = parseInt(String(input.cursor), 10);
    if (!isNaN(parsed) && parsed >= 1) page = parsed;
  } else if (input && input.page) {
    page = Math.max(1, Number(input.page) || 1);
  }

  var data = callXpan("file", tok, {
    method: "search",
    key: query,
    dir: root,
    recursion: 1,
    web: 0,
    page: page,
    num: 100
  });

  var allowed = getAllowedFormats(ctx);
  var rawList = data.list || [];
  var seen = {};
  var items = [];
  for (var i = 0; i < rawList.length; i++) {
    var f = rawList[i];
    if (Number(f.isdir) === 1) continue;
    var fid = String(f.fs_id);
    if (seen[fid]) continue;
    var ext = extOf(f.server_filename);
    if (allowed.indexOf(ext) === -1) continue;
    seen[fid] = true;
    items.push(mapFileToItem(f));
  }

  var hasMore = Boolean(data.has_more);
  return {
    path: "search:" + query,
    title: "搜索：" + query,
    subtitle: "目录范围：" + root,
    breadcrumbs: [{ label: "搜索结果", path: root }],
    items: items,
    hasMore: hasMore,
    nextCursor: hasMore ? String(page + 1) : undefined
  };
}

function catalogResolveDownload(ctx, input) {
  var tok = getToken(ctx);
  var id = (input && input.id) ? String(input.id).trim() : "";
  if (!/^\d+$/.test(id)) {
    throw new Error("UPSTREAM_ERROR: 无效的百度网盘文件 ID");
  }

  var data = callXpan("multimedia", tok, {
    method: "filemetas",
    fsids: "[" + id + "]",
    dlink: 1
  });

  var list = data.list || [];
  if (!list.length || !list[0].dlink) {
    throw new Error("UPSTREAM_ERROR: 未能获取该文件的下载链接");
  }

  var meta = list[0];
  var fileName = meta.server_filename || (input && input.name) || (id + ".txt");
  var sep = meta.dlink.indexOf("?") === -1 ? "?" : "&";
  return {
    url: meta.dlink + sep + "access_token=" + encodeURIComponent(tok),
    fileName: fileName,
    headers: BAIDU_UA
  };
}

globalThis.plugin = {
  testConnection: testConnection,
  catalogList: catalogList,
  catalogSearch: catalogSearch,
  catalogResolveDownload: catalogResolveDownload
};
