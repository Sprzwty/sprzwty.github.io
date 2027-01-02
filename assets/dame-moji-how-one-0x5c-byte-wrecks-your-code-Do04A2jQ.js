const n={en:`# Dame-moji: How One 0x5C Byte Wrecks Your Code


**TL;DR**: The kanji \`能\` is \`0x94 0x5C\` in Shift-JIS. That second byte, \`0x5C\`, is the ASCII backslash \`\\\`. The character isn't a comment marker, but the **hidden backslash hijacks strings and comments**.


## Why it happens


Shift-JIS is variable-length. Trailing bytes overlap with meaningful ASCII, and \`0x5C\` is the worst offender. Encoding-unaware compilers treat it as a real backslash. Japanese devs call these **dame-moji** ("bad characters"): \`能, 表, 十, 構, 暴, ソ, 予, 申, 貼, 禄\` — the katakana \`ソ\` is the most infamous.


## Two classic bugs


\`\`\`c
// Bug 1: string literal breaks
char *s = "能";   // bytes: 94 5C 22
                  // compiler sees: 94, then \\" (escaped quote)
                  // → closing quote consumed → error

// Bug 2: line comment swallows the next line
// last char of this comment is 能
delete_everything();   // ← silently becomes part of the comment above!
\`\`\`


Bug 2 is the killer: \`0x5C + \\n\` is a line-continuation, so the next line joins the comment — **no warning, no diagnostic**.


## How to avoid it

- GCC/Clang: \`finput-charset=cp932 -fexec-charset=utf-8\`
- MSVC: \`/source-charset:utf-8\`
- **Best practice**: put every source file in UTF-8. UTF-8 multi-byte sequences never contain \`0x5C\`
> "\`能\` will never become a comment marker. But the backslash hiding inside it can absolutely hijack your comments and your strings."`,zh:`# ダメ文字：缅怀被 0x5C 耽误的时间


**结论先行**：像 \`能\` 这样的汉字，在 Shift-JIS 里是 \`0x94 0x5C\`，第二字节 \`0x5C\` 就是 ASCII 的反斜杠 \`\\\`。它本身不是注释符，但**隐藏的反斜杠会劫持字符串和注释**。


## 为什么会中招


Shift-JIS 是变长编码，双字节字符的第二字节可能落在 ASCII 可见范围。不感知编码的编译器会把 \`0x5C\` 当真反斜杠。日语里管这个叫「ダメ文字」——\`能、表、十、構、暴、ソ、予、申、貼、禄\` 都是常客，其中 \`ソ\` 最出名。


## 两种典型翻车


\`\`\`c
// 坑1：字符串字面量
char *s = "能";   // 字节流: 94 5C 22
                  // 编译器读到: 94, 然后 \\" ← 引号被转义
                  // → 结束引号被吃掉，报错

// 坑2：行注释被"续行"吞掉下一行
// 注释的最后一个字是能
delete_everything();   // ← 这行悄悄变成上面注释的一部分！
\`\`\`


第二个坑最阴险：\`0x5C + \\n\` = 行续行符，下一行代码被吃进注释里，**没有任何警告**。


## 怎么防

- GCC/Clang：\`finput-charset=cp932 -fexec-charset=utf-8\`
- MSVC：\`/source-charset:utf-8\`
- **最佳实践**：源码统一 UTF-8，从根源上杜绝 \`0x5C\` 出现在多字节序列里
> "\`能\` 不会变成注释符号，但它藏着一根反斜杠，能一刀劫持你的注释和字符串。"`,ja:`# ダメ文字：たった1バイトの 0x5C が起こす惨劇


**結論**：\`能\` はShift-JISで \`0x94 0x5C\`。2バイト目の \`0x5C\` はASCIIの \`\\\`（バックスラッシュ）そのもの。文字自体はコメント記号ではないが、**内部の** **\`\\\`** **が文字列とコメントを乗っ取る**のが「ダメ文字」問題。


## 原因


Shift-JISは可変長。2バイト目がASCIIの意味ある領域と重なることがあり、\`0x5C\` が最悪。エンコーディング非対応のコンパイラは、これを本物の \`\\\` と誤認する。\`能、表、十、構、暴、ソ、予、申、貼、禄\` が代表例。特に \`ソ\` は有名。


## 実害の2パターン


\`\`\`c
// パターン1：文字列リテラルが壊れる
char *s = "能";   // バイト列: 94 5C 22
                  // コンパイラの解釈: 94 → \\" (エスケープされた引用符)
                  // → 閉じ引用符が消える → コンパイルエラー

// パターン2：行コメントが次行を飲み込む
// コメント末尾が能
delete_everything();   // ← この行がコメントの続きになる！
\`\`\`


\`0x5C + 改行\` は行継続扱いされ、**警告なしで**次行がコメント化されるのが恐ろしい。


## 対策

- GCC/Clang：\`finput-charset=cp932 -fexec-charset=utf-8\`
- MSVC：\`/source-charset:utf-8\`
- **ベストプラクティス**：ソースは全部UTF-8。UTF-8のマルチバイト列に \`0x5C\` は絶対出ない
> 「\`能\` はコメント記号にならない。だが中に潜むバックスラッシュが、あなたのコメントと文字列を刺しにくる。」`},e={body:n};export{n as body,e as default};
