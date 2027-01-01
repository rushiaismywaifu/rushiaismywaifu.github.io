"""fx-embed（紅葉帖）的分檔結構與 VxTwitter 備援測試。

背景：FxTwitter API 對部分敏感／年齡限制推文會回 404 NOT_FOUND，但推文其實還在；
fx-embed 會改用 VxTwitter API，並正規化成 FxTwitter 的資料結構。

三組檢查：
1. 結構 —— index.html 只留標記，樣式／行為分割檔的引用關係完整（漏檔、漏 export 會被抓到）。
2. 接線 —— 備援確實掛在查詢主流程上，且原本的錯誤訊息沒被改壞。
3. 行為 —— 用 Node 真正 import `js/api.js` 等純函式模組，拿實際推文的 payload 驗證輸出。
   離線執行、不呼叫外部 API。
"""
from collections import Counter
from json import dumps, loads
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
PAGE_DIR = ROOT / "fx-embed"
PAGE = PAGE_DIR / "index.html"
JS = PAGE_DIR / "js"
CSS = PAGE_DIR / "styles"

# 取自 https://api.vxtwitter.com/Opium_Dee/status/1691896572823339390
# （FxTwitter 對這則推文回 404，正是備援機制要處理的情境）
SENSITIVE_TWEET = {
    "allSameType": True, "article": None, "combinedMediaUrl": None,
    "communityNote": None, "conversationID": "1691896572823339390",
    "date": "Wed Aug 16 19:35:51 +0000 2023", "date_epoch": 1692214551,
    "hasMedia": True, "hashtags": ["IshowSpeed", "Leaked"], "lang": "en",
    "likes": 4945,
    "mediaURLs": ["https://video.twimg.com/ext_tw_video/1691896526178590720/pu/vid/1280x592/_qySOHUau5JYy2fF.mp4"],
    "media_extended": [{
        "altText": None, "duration_millis": 12271, "id_str": "1691896526178590720",
        "size": {"height": 592, "width": 1280},
        "thumbnail_url": "https://pbs.twimg.com/ext_tw_video_thumb/1691896526178590720/pu/img/cQRIUTD8P24xnfjH.jpg",
        "type": "video",
        "url": "https://video.twimg.com/ext_tw_video/1691896526178590720/pu/vid/1280x592/_qySOHUau5JYy2fF.mp4",
    }],
    "pollData": None, "possibly_sensitive": True, "qrt": None, "qrtURL": None,
    "replies": 316, "replyingTo": None, "replyingToID": None, "retweet": None,
    "retweetURL": None, "retweets": 497,
    "text": "IshowSpeed accidentally showed his dick live on stream\n\n#IshowSpeed #Leaked",
    "tweetID": "1691896572823339390",
    "tweetURL": "https://twitter.com/Opium_Dee/status/1691896572823339390",
    "user_name": "HOODBYAIR", "user_screen_name": "Opium_Dee",
    "user_profile_image_url": "https://pbs.twimg.com/profile_images/1/cjYj6_Vd_normal.jpg",
}

MIXED_MEDIA = {
    "tweetID": "1577730467436138524",
    "tweetURL": "https://twitter.com/Twitter/status/1577730467436138524",
    "text": "mixed", "user_name": "Twitter", "user_screen_name": "Twitter",
    "possibly_sensitive": False,
    "media_extended": [
        {"type": "image", "url": "https://pbs.twimg.com/media/A.jpg",
         "thumbnail_url": "https://pbs.twimg.com/media/A.jpg",
         "size": {"width": 1179, "height": 1007}, "altText": "kermit"},
        {"type": "video", "url": "https://video.twimg.com/tweet_video/B.mp4",
         "thumbnail_url": "https://pbs.twimg.com/tweet_video_thumb/B.jpg",
         "size": {"width": 194, "height": 206}, "duration_millis": 0},
        {"type": "video", "url": "https://video.twimg.com/ext_tw_video/C.mp4",
         "thumbnail_url": "https://pbs.twimg.com/ext_tw_video_thumb/C.jpg",
         "size": {"width": 1280, "height": 592}, "duration_millis": 15000},
    ],
}

HARNESS = """
import * as api from './js/api.js';
import * as format from './js/format.js';
import * as mediaUrl from './js/media-url.js';

const fns = { ...api, ...format, ...mediaUrl };
let buf = "";
process.stdin.on("data", (d) => buf += d);
process.stdin.on("end", () => {
  const cases = JSON.parse(buf);
  const out = cases.map((c) => {
    try {
      return { ok: true, value: fns[c.fn](...(c.args || [])) };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });
  process.stdout.write(JSON.stringify(out));
});
"""


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


class PageStructureTest(unittest.TestCase):
    """分檔後引用關係必須完整：漏一個檔案或漏一個 export 都會讓頁面掛掉。"""

    @classmethod
    def setUpClass(cls):
        cls.html = read(PAGE)
        cls.js_files = sorted(JS.glob("*.js"))
        cls.sources = {p.name: read(p) for p in cls.js_files}

    def test_page_and_folders_exist(self):
        self.assertTrue(PAGE.exists(), f"找不到頁面：{PAGE}")
        for folder in (JS, CSS):
            self.assertTrue(folder.is_dir(), f"缺少目錄：{folder}")

    def test_no_inline_blocks_left(self):
        self.assertNotIn("<style>", self.html, "樣式應該都搬到 styles/")
        self.assertNotIn("<script>", self.html, "腳本應該都搬到 js/ 的模組")

    def test_referenced_local_assets_exist(self):
        refs = re.findall(r'(?:href|src)="(\./[^"?]+)"', self.html)
        self.assertIn("./styles/base.css", refs)
        self.assertIn("./styles/viewer.css", refs)
        self.assertIn("./styles/overlay.css", refs)
        self.assertIn("./js/app.js", refs)
        for ref in refs:
            with self.subTest(ref=ref):
                self.assertTrue((PAGE_DIR / ref.lstrip("./")).exists(), f"引用了不存在的檔案：{ref}")

    def test_entry_point_is_a_module(self):
        self.assertIn('<script type="module" src="./js/app.js"></script>', self.html)
        # 只需要進入點；其餘模組由 import 圖帶入
        self.assertEqual(len(re.findall(r"<script[^>]*>", self.html)), 1)

    def test_stylesheets_load_in_document_order(self):
        order = [name for name in ("base.css", "viewer.css", "overlay.css")
                 if f"./styles/{name}" in self.html]
        positions = [self.html.index(f'./styles/{name}') for name in order]
        self.assertEqual(positions, sorted(positions), "樣式載入順序被調動，覆寫關係會變")

    def test_relative_imports_resolve(self):
        for name, source in self.sources.items():
            for target in re.findall(r"from '\./([A-Za-z0-9_.-]+\.js)'", source):
                with self.subTest(module=name, target=target):
                    self.assertIn(target, self.sources, f"{name} import 了不存在的 {target}")

    @staticmethod
    def exported_names(source: str) -> set:
        block = re.search(r"export \{([^}]*)\}", source, re.S)
        return set(re.findall(r"[\w$]+", block.group(1))) if block else set()

    def test_imported_names_are_exported(self):
        exported = {name: self.exported_names(source) for name, source in self.sources.items()}
        # app.js 是進入點，不需要 export，但一定要真的被 index.html 載入
        self.assertIn("app.js", exported)
        for name, source in self.sources.items():
            for names, target in re.findall(r"import \{([^}]*)\} from '\./([A-Za-z0-9_.-]+\.js)'", source):
                for imported in re.findall(r"[\w$]+", names):
                    with self.subTest(module=name, imported=imported, target=target):
                        self.assertIn(imported, exported.get(target, set()),
                                      f"{target} 沒有 export {imported}")

    def test_no_scratch_markers_left(self):
        for name, source in self.sources.items():
            with self.subTest(module=name):
                self.assertNotIn("[vx-fallback:", source)

    def test_every_module_has_a_header(self):
        for name, source in self.sources.items():
            with self.subTest(module=name):
                self.assertTrue(source.startswith("/* 紅葉帖 · "), f"{name} 缺檔頭說明")

    def test_folder_readme_documents_files(self):
        readme = PAGE_DIR / "README.md"
        self.assertTrue(readme.exists(), "fx-embed/README.md 不见了")
        text = read(readme)
        for name in self.sources:
            with self.subTest(module=name):
                self.assertIn(name, text)
        for path in CSS.iterdir():
            with self.subTest(style=path.name):
                self.assertIn(path.name, text)


class FallbackWiringTest(unittest.TestCase):
    """備援是否真的接在查詢主流程上（避免改到一半被靜態回退）。"""

    @classmethod
    def setUpClass(cls):
        cls.lookup = read(JS / "lookup.js")
        cls.api = read(JS / "api.js")
        cls.config = read(JS / "config.js")

    def test_api_bases(self):
        self.assertIn("const API_BASE   = 'https://api.fxtwitter.com/i/status/'", self.config)
        self.assertIn("const VX_API_BASE = 'https://api.vxtwitter.com/'", self.config)

    def test_lookup_still_prefers_fxtwitter(self):
        # FxTwitter 仍是主來源，VxTwitter 只在拿不到推文時才查詢
        self.assertIn("fx = await fetchJson(API_BASE + id, ctrl.signal)", self.lookup)
        self.assertLess(self.lookup.index("fx = await fetchJson(API_BASE + id"),
                        self.lookup.index("await fetchJson(`${VX_API_BASE}"))

    def test_lookup_falls_back_with_handle_and_id(self):
        self.assertIn(
            "await fetchJson(`${VX_API_BASE}${extractHandle(raw)}/status/${id}`, ctrl.signal)",
            self.lookup,
        )

    def test_fallback_runs_only_when_fx_has_no_tweet(self):
        self.assertIn("if(!tweet){", self.lookup)
        self.assertIn("if(vx.data && vx.data.tweetID) tweet = normalizeVxTweet(vx.data, id)", self.lookup)

    def test_timeout_still_surfaces_abort_message(self):
        # 逾時必須往上丟，否則會被誤判成「找不到推文」
        self.assertIn("if(ctrl.signal.aborted) throw err", self.lookup)

    def test_original_error_messages_preserved(self):
        for msg in ("🔒 此推文來自受保護的帳戶，無法存取",
                    "❌ 找不到此推文，可能已被刪除",
                    "⚠️ API 暫時無法使用，請稍後再試"):
            with self.subTest(msg=msg):
                self.assertIn(msg, self.lookup)

    def test_render_consumes_normalized_tweet(self):
        self.assertIn("render(tweet);", self.lookup)
        self.assertIn("pushRecent(tweet);", self.lookup)
        self.assertNotIn("render(data.tweet);", self.lookup)

    def test_render_and_media_stay_source_agnostic(self):
        # 正規化的好處：渲染端不需要任何來源判斷
        for name in ("render.js", "media.js", "lightbox.js", "download.js"):
            with self.subTest(module=name):
                self.assertNotIn("vxtwitter", read(JS / name).lower())


@unittest.skipUnless(shutil.which("node"), "此環境沒有 Node，跳過正規化行為測試")
class BehaviorTest(unittest.TestCase):
    """直接 import 上線的 ES module，測真實代碼而非複製一份。"""

    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix="fx-embed-test-"))
        shutil.copytree(JS, cls.tmp / "js")
        (cls.tmp / "package.json").write_text('{"type": "module"}', encoding="utf-8")
        (cls.tmp / "harness.mjs").write_text(HARNESS, encoding="utf-8")

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def run_js(self, cases):
        proc = subprocess.run(["node", str(self.tmp / "harness.mjs")],
                              input=dumps(cases), capture_output=True, text=True, timeout=30,
                              cwd=str(self.tmp))
        self.assertEqual(proc.returncode, 0, proc.stderr[-2000:])
        results = loads(proc.stdout)
        for case, result in zip(cases, results):
            self.assertTrue(result["ok"], f'{case["fn"]} 拋錯：{result.get("error")}')
        return [r["value"] for r in results]

    def test_extract_tweet_id_accepts_the_user_url(self):
        urls = ["https://x.com/Opium_Dee/status/1691896572823339390",
                "https://twitter.com/Opium_Dee/status/1691896572823339390",
                "https://fixupx.com/Opium_Dee/status/1691896572823339390",
                "x.com/Opium_Dee/status/1691896572823339390",
                "1691896572823339390"]
        self.assertEqual(self.run_js([{"fn": "extractTweetId", "args": [u]} for u in urls]),
                         ["1691896572823339390"] * len(urls))

    def test_extract_tweet_id_rejects_foreign_urls(self):
        for bad in ["https://example.com/x/status/1234567890", "https://x.com/Opium_Dee",
                    "not a url at all"]:
            with self.subTest(value=bad):
                self.assertIsNone(self.run_js([{"fn": "extractTweetId", "args": [bad]}])[0])

    def test_extract_handle(self):
        cases = ["https://x.com/Opium_Dee/status/1691896572823339390",
                 "https://twitter.com/Foo_Bar/status/1",
                 "https://x.com/status/1691896572823339390",
                 "1691896572823339390",
                 "https://vxtwitter.com/Opium_Dee/status/1"]
        self.assertEqual(self.run_js([{"fn": "extractHandle", "args": [c]} for c in cases]),
                         ["Opium_Dee", "Foo_Bar", "Twitter", "Twitter", "Opium_Dee"])

    def test_sensitive_tweet_matches_renderer_contract(self):
        t = self.run_js([{"fn": "normalizeVxTweet", "args": [SENSITIVE_TWEET, "1691896572823339390"]}])[0]
        self.assertEqual(t["id"], "1691896572823339390")
        self.assertEqual(t["url"], "https://x.com/Opium_Dee/status/1691896572823339390")
        self.assertEqual(t["author"]["screen_name"], "Opium_Dee")
        self.assertEqual(t["author"]["name"], "HOODBYAIR")
        self.assertEqual(t["author"]["avatar_url"], SENSITIVE_TWEET["user_profile_image_url"])
        self.assertEqual(t["created_timestamp"], 1692214551)
        self.assertEqual((t["likes"], t["retweets"], t["replies"]), (4945, 497, 316))
        self.assertTrue(t["possibly_sensitive"])          # 敏感遮罩照常生效
        self.assertEqual(len(t["media"]["all"]), 1)
        m = t["media"]["all"][0]
        self.assertEqual(m["type"], "video")
        self.assertEqual(m["url"], SENSITIVE_TWEET["media_extended"][0]["url"])
        self.assertEqual(m["thumbnail_url"], SENSITIVE_TWEET["media_extended"][0]["thumbnail_url"])
        self.assertEqual((m["width"], m["height"]), (1280, 592))
        self.assertAlmostEqual(m["duration"], 12.271)
        self.assertIsNone(t["views"])                     # VxTwitter 沒有瀏覽數

    def test_media_type_mapping(self):
        media = self.run_js([{"fn": "normalizeVxTweet", "args": [MIXED_MEDIA, "1"]}])[0]["media"]["all"]
        # image → photo、無時長的 tweet_video → gif（交給 convertGifUrl）、有時長 → video
        self.assertEqual([m["type"] for m in media], ["photo", "gif", "video"])
        self.assertEqual(media[0]["alt_text"], "kermit")
        self.assertIsNone(media[1]["duration"])
        self.assertAlmostEqual(media[2]["duration"], 15)

    def test_legacy_media_urls_only(self):
        payload = {"tweetID": "1", "text": "legacy", "possibly_sensitive": False,
                   "mediaURLs": ["https://video.twimg.com/x/vid.mp4",
                                 "https://pbs.twimg.com/media/Y.jpg"]}
        media = self.run_js([{"fn": "normalizeVxTweet", "args": [payload, "1"]}])[0]["media"]["all"]
        self.assertEqual([m["type"] for m in media], ["video", "photo"])

    def test_text_only_tweet_has_no_media(self):
        t = self.run_js([{"fn": "normalizeVxTweet",
                          "args": [{"tweetID": "1", "text": "just words"}, "1"]}])[0]
        self.assertIsNone(t["media"])
        self.assertEqual(t["url"], "")

    def test_id_falls_back_to_requested_id(self):
        t = self.run_js([{"fn": "normalizeVxTweet", "args": [{"text": "no id"}, "1691896572823339390"]}])[0]
        self.assertEqual(t["id"], "1691896572823339390")

    def test_video_and_gif_urls_still_routed_through_proxy(self):
        # 備援回來的網址一樣要能被既有代理流程處理，否則影片會掛
        video = "https://video.twimg.com/ext_tw_video/1691896526178590720/pu/vid/1280x592/_qySOHUau5JYy2fF.mp4"
        gif = "https://video.twimg.com/tweet_video/FeU5fh1XkA0vDAE.mp4"
        results = self.run_js([
            {"fn": "proxyVideoUrl", "args": [video]},
            {"fn": "convertGifUrl", "args": [gif]},
            {"fn": "photoSize", "args": ["https://pbs.twimg.com/media/A.jpg", "orig"]},
            {"fn": "isHevc", "args": [video]},
            {"fn": "isHevc", "args": ["https://video.twimg.com/x/hevc/y.mp4"]},
        ])
        self.assertEqual(results[0], video.replace("video.twimg.com", "video.fxtwitter.com"))
        self.assertEqual(results[1], "https://gif.fxtwitter.com/tweet_video/FeU5fh1XkA0vDAE.gif")
        self.assertEqual(results[2], "https://pbs.twimg.com/media/A.jpg?name=orig")
        self.assertFalse(results[3])
        self.assertTrue(results[4])

    def test_formatters_used_by_the_fallback_render(self):
        values = self.run_js([
            {"fn": "fmtNum", "args": [4945]}, {"fn": "fmtNum", "args": [49450]},
            {"fn": "fmtNum", "args": [494500000]}, {"fn": "fmtNum", "args": [None]},
            {"fn": "fmtDur", "args": [12.271]}, {"fn": "fmtDur", "args": [None]},
            {"fn": "toCjk", "args": [3]}, {"fn": "toCjk", "args": [21]},
        ])
        self.assertEqual(values, ["4,945", "4.9萬", "4.9億", None, "0:12", "", "三", "二十一"])


class ReadmeTest(unittest.TestCase):
    def test_root_readme_mentions_fallback_and_structure(self):
        text = read(ROOT / "README.md")
        self.assertIn("VxTwitter", text, "FxEmbed 條目要提到備援來源")
        self.assertIn("styles/*.css", text)
        self.assertIn("js/*.js", text)
        self.assertIn("fx-embed/README.md", text, "要導向分檔說明")

    def test_page_readme_matches_shipped_files(self):
        text = read(PAGE_DIR / "README.md")
        for path in sorted((PAGE_DIR / "js").iterdir()) + sorted((PAGE_DIR / "styles").iterdir()):
            with self.subTest(file=path.name):
                self.assertIn(path.name, text)


if __name__ == "__main__":
    unittest.main()
