# app.mytradepilot.io: serve every app route with HTTP 200

The hosting set-up is not in this repo or the website repo, so these are console steps. Nothing has been changed.

## What the live site does (checked 4 December 2026, mobile user agent)

| URL | Result |
|---|---|
| `/` | 200 |
| `/trades/join` | 301 to `/trades/join/`, then **404** |
| `/trades/join/` | **404** |
| `/login?type=trade` | 301 to `/login/?type=trade`, then **404** |
| `/join`, `/join?trade=plumber` (homeowner job hand-off) | 301 to `/join/...`, then **404** |
| a made-up path | 301 to add a slash, then 404 |
| a missing `/assets/*.js` | 404 (correct, keep this) |

The responses carry `Server: AmazonS3` and CloudFront headers. The app appears to load because S3 or CloudFront serves
`index.html` as the error page, with a 404 status.

## Before you start

1. CloudFront console: find the distribution whose alternate domain is `app.mytradepilot.io`.
2. Note down, so it can be undone:
   - **Origins** tab: is the origin an S3 *website endpoint* (`*.s3-website.*.amazonaws.com`) or a REST endpoint
     (`*.s3.*.amazonaws.com`)?
   - **Behaviors** tab: any functions or Lambda@Edge already attached to the default behaviour.
   - **Error pages** tab: every custom error response.
   - The S3 bucket's **Static website hosting** settings, including any redirection rules.
3. Find where the 301 "add a slash" comes from (website endpoint, a redirection rule, or an existing function). If a
   function already adds the slash, edit it rather than adding a second one.

## The change

### 1. Create a CloudFront Function

CloudFront > Functions > Create function. Name `tp-app-spa-routing`, runtime `cloudfront-js-2.0`.

```js
function handler(event) {
  var request = event.request;
  var uri = request.uri;

  // Canonical form of every app route has no trailing slash: one 301 to it.
  if (uri.length > 1 && uri.charAt(uri.length - 1) === "/") {
    var query = [];
    for (var key in request.querystring) {
      var entry = request.querystring[key];
      var values = entry.multiValue ? entry.multiValue : [entry];
      for (var i = 0; i < values.length; i++) query.push(key + "=" + values[i].value);
    }
    var location = uri.replace(/\/+$/, "") || "/";
    if (query.length) location += "?" + query.join("&");
    return { statusCode: 301, statusDescription: "Moved Permanently", headers: { location: { value: location } } };
  }

  // App routes have no file extension: serve the app shell with 200. Real files pass through,
  // so a missing asset still returns 404.
  var last = uri.substring(uri.lastIndexOf("/") + 1);
  if (last.indexOf(".") === -1) request.uri = "/index.html";
  return request;
}
```

Test it in the console with `/trades/join`, `/trades/join/`, `/login` (query `type=trade`), `/join` and
`/assets/x.js`, then **Publish**.

### 2. Attach it

Distribution > Behaviors > Default (`*`) > Edit > Function associations > **Viewer request** > CloudFront Functions >
`tp-app-spa-routing`. Save. If `/api/*` or another behaviour exists, leave it without this function.

### 3. Remove the 404 fallback

- **Error pages** tab: delete any custom error response that maps 403 or 404 to `/index.html`.
- S3 bucket > Properties > Static website hosting: if the **error document** is `index.html`, change it to a real
  error page (or clear it). With the function in place app routes no longer depend on it.
- If the origin is the website endpoint and it still issues the slash redirect, the function runs first, so it no
  longer reaches the origin for extensionless paths.

### 4. Invalidate

Invalidations > Create > `/*`.

## Verify

```bash
UA="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1"
for u in /trades/join /trades/join/ "/login?type=trade" /join /zz-missing.js; do
  echo "== $u"; curl -sIL -A "$UA" "https://app.mytradepilot.io$u" | grep -iE "^(HTTP|location)"
done
```

Expected: every app route ends in **200** with at most one redirect, and `/zz-missing.js` returns **404**.

## Also to do (held back with Part B)

- Add `<meta name="robots" content="noindex">` to the app shell. `index.html` currently says `index, follow` and has a
  canonical pointing at `https://mytradepilot.io/`.

## Canonical route form

No trailing slash (`/trades/join`, `/join`, `/login`). The website already links to this form.
