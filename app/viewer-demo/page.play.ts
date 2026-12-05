import { test, expect } from "@playwright/test";

test.describe("ログイン不要の表示確認ページ", () => {
    test("サンプルの一覧が表示される", async ({ page }) => {
        await page.goto("/viewer-demo");
        await expect(page.getByRole("link", { name: "表示確認用サンプル（縦書き）" })).toBeVisible();
        await expect(page.getByRole("link", { name: "表示確認用サンプル（横書き）" })).toBeVisible();
    });

    for (const mode of ["vertical", "horizontal"] as const) {
        test(`ログインせずにサンプル本文を表示できる (${mode})`, async ({ page }) => {
            const notionRequests: string[] = [];
            page.on("request", (request) => {
                if (request.url().includes("/notion/") || request.url().includes("api.notion.com")) {
                    notionRequests.push(request.url());
                }
            });

            await page.goto(`/viewer-demo?mode=${mode}`);
            await expect(page.locator("foliate-view")).toBeAttached();
            const expectedTitle = mode === "vertical" ? "表示確認用サンプル（縦書き）" : "表示確認用サンプル（横書き）";
            await expect(page).toHaveTitle(expectedTitle);
            // 最後に読んだ書籍として保存しない
            expect(await page.evaluate(() => localStorage.getItem("mubook-hon-last-read"))).toBeNull();
            // Notionとは通信しない
            expect(notionRequests).toEqual([]);
        });
    }

    test("ログイン済みでもNotionと通信しない", async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem(
                "mubook-hon-notion",
                JSON.stringify({
                    apiKey: "mock-notion-token",
                    bookListDatabaseId: "mock-book-db",
                    bookMemoDatabaseId: "mock-memo-db"
                })
            );
        });
        const notionRequests: string[] = [];
        page.on("request", (request) => {
            if (request.url().includes("/notion/") || request.url().includes("api.notion.com")) {
                notionRequests.push(request.url());
            }
        });
        await page.goto("/viewer-demo?mode=vertical");
        await expect(page.locator("foliate-view")).toBeAttached();
        await expect(page).toHaveTitle("表示確認用サンプル（縦書き）");
        await page.waitForTimeout(1000);
        expect(notionRequests).toEqual([]);
    });
});

test.describe("本文の選択", () => {
    for (const mode of ["vertical", "horizontal"] as const) {
        test(`ページの端を長押ししても本文全体が選択されないよう、本文以外は選択できない (${mode})`, async ({
            page
        }) => {
            await page.goto(`/viewer-demo?mode=${mode}`);
            await expect(page.locator("foliate-view")).toBeAttached();
            // ページの端やページ間の余白は本の iframe の <html> の padding / column-gap
            await expect
                .poll(async () => {
                    const frame = page.frames().find((f) => f !== page.mainFrame());
                    if (!frame) return null;
                    // 本の iframe は読み込み中に作り直されることがあるので、評価に失敗したら次の poll で再試行する
                    return frame
                        .evaluate(() => {
                            const html = getComputedStyle(document.documentElement);
                            const body = getComputedStyle(document.body);
                            return {
                                html: html.webkitUserSelect || html.userSelect,
                                body: body.webkitUserSelect || body.userSelect
                            };
                        })
                        .catch(() => null);
                })
                .toEqual({ html: "none", body: "text" });
            // 本の周りの余白（iframeの外）も選択できない
            const container = await page
                .locator("foliate-view")
                .evaluate((el) => getComputedStyle(el.parentElement as Element).userSelect);
            expect(container).toBe("none");
        });
    }
});

test.describe("メモのストック", () => {
    test("同じ内容は重複してストックされず、ストック後に選択が外れる", async ({ page }) => {
        await page.goto("/viewer-demo?mode=horizontal");
        await expect(page.locator("foliate-view")).toBeAttached();
        const stockButton = page.getByTitle("Stock Memo");
        await expect(stockButton).toBeEnabled();
        // 開発サーバーのNext.jsのインジケーターがボタンに重なりクリックを奪うので隠す
        await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });

        const selectFirstParagraph = async () => {
            await expect
                .poll(async () => {
                    const frame = page.frames().find((f) => f !== page.mainFrame());
                    if (!frame) return "";
                    return frame
                        .evaluate(() => {
                            const p = document.querySelector("body p") ?? document.body;
                            const range = document.createRange();
                            range.selectNodeContents(p);
                            const selection = document.getSelection();
                            selection?.removeAllRanges();
                            selection?.addRange(range);
                            return selection?.toString().trim() ?? "";
                        })
                        .catch(() => "");
                })
                .not.toBe("");
        };
        const selectedText = async () => {
            const frame = page.frames().find((f) => f !== page.mainFrame());
            return frame?.evaluate(() => document.getSelection()?.toString() ?? "");
        };

        await selectFirstParagraph();
        await stockButton.click();
        await expect(stockButton).toHaveText("📁+1");
        // ストックしたら選択が外れる
        expect(await selectedText()).toBe("");

        // 同じ範囲をもう一度ストックしても増えず、追加済みと通知される
        await selectFirstParagraph();
        await stockButton.click();
        await expect(page.getByText("Already stocked", { exact: true })).toBeVisible();
        await expect(stockButton).toHaveText("📁+1");
        expect(await selectedText()).toBe("");
    });
});
