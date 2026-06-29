#!/usr/bin/env python3
import os, sys, re, glob
from fpdf import FPDF

FONT_PATH = "/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc"
FONT_BOLD_PATH = "/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc"

class StoryPDF(FPDF):
    def __init__(self):
        super().__init__()
        self.add_font("HG", "", FONT_PATH)
        self.add_font("HG", "B", FONT_BOLD_PATH)
        self.set_auto_page_break(auto=True, margin=20)

    def chapter_title(self, level, text):
        sizes = {1: 20, 2: 16, 3: 13}
        self.set_font("HG", "B", sizes.get(level, 12))
        if level == 1:
            self.ln(10)
        elif level == 2:
            self.ln(6)
        else:
            self.ln(3)
        self.multi_cell(w=0, h=sizes.get(level, 12) * 0.6, text=text)
        self.ln(4)

    def dialogue(self, speaker, text):
        self.set_font("HG", "B", 10)
        self.cell(w=0, h=6, text=f"{speaker}: ", new_x="END")
        self.set_font("HG", "", 10)
        remaining_w = self.w - self.x - self.r_margin
        self.multi_cell(w=remaining_w, h=6, text=text)
        self.ln(2)

    def narration(self, text):
        self.set_font("HG", "", 10)
        self.set_text_color(100, 100, 100)
        self.multi_cell(w=0, h=6, text=text)
        self.set_text_color(0, 0, 0)
        self.ln(2)

    def separator(self):
        y = self.get_y()
        self.line(self.l_margin + 20, y, self.w - self.r_margin - 20, y)
        self.ln(6)

    def plain_text(self, text):
        self.set_font("HG", "", 10)
        self.multi_cell(w=0, h=6, text=text)
        self.ln(2)


def md_to_pdf(md_path, pdf_path):
    pdf = StoryPDF()
    pdf.add_page()

    with open(md_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")

            if not line.strip():
                continue

            if line.startswith("### "):
                pdf.chapter_title(3, line[4:])
            elif line.startswith("## "):
                pdf.chapter_title(2, line[3:])
            elif line.startswith("# "):
                pdf.chapter_title(1, line[2:])
            elif line == "---":
                pdf.separator()
            elif line.startswith("_") and line.endswith("_"):
                text = line[1:-1]
                text = re.sub(r"<[^>]+>", "", text)
                pdf.narration(text)
            elif line.startswith("**"):
                m = re.match(r"\*\*(.+?)\*\*:\s*(.*)", line)
                if m:
                    pdf.dialogue(m.group(1), re.sub(r"<[^>]+>", "", m.group(2)))
                else:
                    pdf.plain_text(re.sub(r"\*\*(.+?)\*\*", r"\1", line))
            else:
                pdf.plain_text(line)

    pdf.output(pdf_path)
    print(f"  -> {pdf_path}")


def main():
    out_dir = sys.argv[1] if len(sys.argv) > 1 else "."

    md_files = sorted(glob.glob(os.path.join(out_dir, "stories-*.md")))
    for md_path in md_files:
        pdf_path = md_path.replace(".md", ".pdf")
        print(f"PDF: {os.path.basename(md_path)}")
        md_to_pdf(md_path, pdf_path)

    print("All PDFs done.")


if __name__ == "__main__":
    main()
