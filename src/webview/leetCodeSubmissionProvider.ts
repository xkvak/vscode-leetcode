// Copyright (c) jdneo. All rights reserved.
// Licensed under the MIT license.

import { ViewColumn } from "vscode";
import { openKeybindingsEditor, promptHintMessage } from "../utils/uiUtils";
import { ILeetCodeWebviewOption, LeetCodeWebview } from "./LeetCodeWebview";
import { markdownEngine } from "./markdownEngine";

class LeetCodeSubmissionProvider extends LeetCodeWebview {

    protected readonly viewType: string = "leetcode.submission";
    private result: IResult;
    private accepted: boolean;

    public show(resultString: string): void {
        this.result = this.parseResult(resultString);
        // The CLI prefixes the first line with ✔/√/v on success and ✘/×/x on failure
        const icon: RegExpMatchArray | null = resultString.match(/^  ([√×✔✘vx]) /m);
        // Test runs can come back "Accepted" with a wrong answer, so require every case to match
        // ponytail: exact string match, so "any order" problems show red on a correct answer
        const expected: string[] | undefined = this.result["Expected Answer"];
        const outputKey: string | undefined = Object.keys(this.result).find((k: string) => k.startsWith("Output"));
        const allCasesPass: boolean = !expected || (outputKey !== undefined && this.result[outputKey].join("\n") === expected.join("\n"));
        if (!allCasesPass && this.result.messages[0] === "Finished") {
            this.result.messages[0] = "Wrong Answer";
        }
        this.accepted = icon !== null && "√✔v".includes(icon[1]) && allCasesPass;
        this.showWebviewInternal();
        this.showKeybindingsHint();
    }

    protected getWebviewOption(): ILeetCodeWebviewOption {
        return {
            title: "Submission",
            viewColumn: ViewColumn.Two,
        };
    }

    protected getWebviewContent(): string {
        const styles: string = markdownEngine.getStyles();
        const [state, passed = "", ...rest] = this.result.messages;
        const title: string = `<h2 class="${this.accepted ? "ok" : "fail"}">${state}<span class="passed">${passed}</span></h2>`;
        const messages: string[] = rest.map((m: string) => `* ${m}`);
        const sections: string[] = Object.keys(this.result)
            .filter((key: string) => key !== "messages")
            .map((key: string) => [
                `### ${key}`,
                "```",
                this.result[key].join("\n"),
                "```",
            ].join("\n"));
        const body: string = markdownEngine.render([
            ...messages,
            ...sections,
        ].join("\n"));
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https:; script-src vscode-resource:; style-src vscode-resource: 'unsafe-inline';"/>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                ${styles}
                <style>
                    h2.ok { color: #2cbb5d; }
                    .vscode-light h2.ok { color: #1a9a4b; }
                    h2.fail { color: #f8615c; }
                    .vscode-light h2.fail { color: #ef4743; }
                    h2 .passed { margin-left: 8px; font-size: 0.6em; font-weight: normal; color: var(--vscode-descriptionForeground); }
                </style>
            </head>
            <body class="vscode-body 'scrollBeyondLastLine' 'wordWrap' 'showEditorSelection'" style="tab-size:4">
                ${title}
                ${body}
            </body>
            </html>
        `;
    }

    protected onDidDisposeWebview(): void {
        super.onDidDisposeWebview();
    }

    private async showKeybindingsHint(): Promise<void> {
        await promptHintMessage(
            "hint.commandShortcut",
            'You can customize shortcut key bindings in File > Preferences > Keyboard Shortcuts with query "leetcode".',
            "Open Keybindings",
            (): Promise<any> => openKeybindingsEditor("leetcode solution"),
        );
    }

    private parseResult(raw: string): IResult {
        raw = raw.concat("  √ "); // Append a dummy sentinel to the end of raw string
        const regSplit: RegExp = /  [√×✔✘vx] ([^]+?)\n(?=  [√×✔✘vx] )/g;
        const regKeyVal: RegExp = /(.+?): ([^]*)/;
        const result: IResult = { messages: [] };
        let entry: RegExpExecArray | null;
        do {
            entry = regSplit.exec(raw);
            if (!entry) {
                continue;
            }
            const kvMatch: RegExpExecArray | null = regKeyVal.exec(entry[1]);
            if (kvMatch) {
                const [key, value] = kvMatch.slice(1);
                if (value) { // Do not show empty string
                    if (!result[key]) {
                        result[key] = [];
                    }
                    result[key].push(value);
                }
            } else {
                result.messages.push(entry[1]);
            }
        } while (entry);
        return result;
    }
}

interface IResult {
    [key: string]: string[];
    messages: string[];
}

export const leetCodeSubmissionProvider: LeetCodeSubmissionProvider = new LeetCodeSubmissionProvider();
