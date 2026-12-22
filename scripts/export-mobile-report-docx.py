#!/usr/bin/env python3
"""
Chuyển đổi docs/MOBILE_TECHNICAL_REPORT.md sang file Word (.docx)
định dạng chuẩn báo cáo đồ án đại học môn Phát triển Ứng dụng Đa nền tảng.

Mặc định:
  Input : d:/DrMayDay/DrMayDayMobile/docs/MOBILE_TECHNICAL_REPORT.md
  Output: D:/DrMayDay/BaoCao_DrMayDay_Mobile.docx
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from typing import List, Optional, Tuple

from PIL import Image
from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Pt, RGBColor


FONT_NAME = "Times New Roman"
COLOR_TEXT = RGBColor(0x00, 0x00, 0x00)
COLOR_NAVY = RGBColor(0x1B, 0x36, 0x5D)
COLOR_SUBNAVY = RGBColor(0x1F, 0x4E, 0x79)
COLOR_MUTED = RGBColor(0x4A, 0x55, 0x68)
HEX_NAVY = "1B365D"
HEX_BORDER = "7F93A8"
HEX_HEADER_BG = "E8F0F8"
HEX_ZEBRA_BG = "F8FAFC"
HEX_BOX_BG = "F4F7FA"

PAGE_WIDTH_CM = 21.0
PAGE_HEIGHT_CM = 29.7
MARGIN_LEFT_CM = 3.0
MARGIN_RIGHT_CM = 2.0
MARGIN_TOP_CM = 2.5
MARGIN_BOTTOM_CM = 2.5
CONTENT_WIDTH_CM = PAGE_WIDTH_CM - MARGIN_LEFT_CM - MARGIN_RIGHT_CM  # 16.0 cm
IMAGE_TARGET_WIDTH_CM = 15.5
IMAGE_MAX_HEIGHT_CM = 20.0

ABBREVIATIONS: List[Tuple[str, str]] = [
    ("ADR", "Architecture Decision Record — Bản ghi Quyết định Kiến trúc (ADR-0001 đến ADR-0006)"),
    ("AECT", "Angioedema Control Test — Thang điểm đánh giá mức độ kiểm soát phù mạch (PROMs)"),
    ("AES-128", "Advanced Encryption Standard 128-bit — Chuẩn mã hóa kho dữ liệu y tế cục bộ MMKV"),
    ("APK", "Android Package Kit — Gói tệp cài đặt ứng dụng trên hệ điều hành Android"),
    ("ATS", "App Transport Security — Cơ chế ép kết nối HTTPS an toàn mặc định trên iOS"),
    ("BHYT", "Bảo hiểm Y tế — Thông tin thẻ bảo hiểm quản lý trong hồ sơ bệnh nhân"),
    ("CI/CD", "Continuous Integration / Continuous Delivery — Tích hợp và đóng gói liên tục"),
    ("CIndU", "Chronic Inducible Urticaria — Bệnh mày đay cảm ứng mạn tính (7 nhóm nghiệm pháp kích thích)"),
    ("CLS", "Cận lâm sàng — Nhóm chỉ định và kết quả xét nghiệm (Anti-TPO, IgE, công thức máu...)"),
    ("CSU", "Chronic Spontaneous Urticaria — Bệnh mày đay tự phát mạn tính"),
    ("CU-Q2oL", "Chronic Urticaria Quality of Life — Bộ câu hỏi đánh giá chất lượng sống bệnh nhân mày đay mạn"),
    ("DLQI", "Dermatology Life Quality Index — Chỉ số chất lượng sống chuyên khoa da liễu"),
    ("E2E", "End-to-End Testing — Kiểm thử xuyên suốt toàn tuyến nghiệp vụ từ giao diện đến dữ liệu"),
    ("FCM", "Firebase Cloud Messaging — Dịch vụ gửi/nhận thông báo đẩy đa nền tảng Android & iOS"),
    ("FR / NFR", "Functional / Non-Functional Requirements — Yêu cầu chức năng và yêu cầu phi chức năng"),
    ("HEIC / HEIF", "High Efficiency Image Container/Format — Định dạng ảnh mặc định của camera iPhone"),
    ("HIS", "Hospital Information System — Hệ thống thông tin bệnh viện (nguồn dữ liệu đồng bộ)"),
    ("HSS7 / ISS7", "Hives / Itch Severity Score (7 ngày) — Hai thành phần sẩn phù và ngứa của thang điểm UAS7"),
    ("IPA", "iOS App Store Package — Tệp gói ứng dụng iOS (xuất bản Unsigned IPA cài qua Sideloadly)"),
    ("JSI", "JavaScript Interface — Lớp giao tiếp C++ trực tiếp không qua JSON Bridge trong React Native New Architecture"),
    ("JWT", "JSON Web Token — Chuỗi mã hóa xác thực phiên gồm cặp access_token và refresh_token"),
    ("LOC", "Lines of Code — Tổng số dòng mã nguồn thực tế đo theo chuẩn wc -l"),
    ("MMKV", "Memory-Mapped Key-Value Storage — Kho lưu trữ khóa–giá trị hiệu năng cao chạy C++ qua Nitro Modules"),
    ("PHPicker", "PHPickerViewController — Trình chọn ảnh hệ thống ngoài tiến trình trên iOS không cần xin quyền thư viện"),
    ("PROMs", "Patient-Reported Outcome Measures — Nhóm thang điểm kết quả do người bệnh tự đánh giá"),
    ("SPM", "Swift Package Manager — Trình quản lý gói của Apple (Firebase Apple SDK 13 yêu cầu dynamic frameworks)"),
    ("TLS", "Transport Layer Security — Giao thức mã hóa tầng vận chuyển bảo vệ API qua HTTPS"),
    ("UAS7", "Urticaria Activity Score over 7 days — Chỉ số đánh giá mức độ hoạt động bệnh mày đay trong 7 ngày (0–42)"),
    ("UAT", "User Acceptance Testing — Kiểm thử chấp nhận người dùng theo kịch bản thực tế"),
    ("UCT", "Urticaria Control Test — Thang điểm đánh giá mức độ kiểm soát bệnh mày đay (PROMs)"),
]


def set_run_font(
    run,
    size_pt: float = 13.0,
    bold: Optional[bool] = None,
    italic: Optional[bool] = None,
    color: Optional[RGBColor] = COLOR_TEXT,
    font_name: str = FONT_NAME,
) -> None:
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    if color is not None:
        run.font.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), font_name)


def apply_style_tnr(style, size_pt: float, bold: bool = False, italic: bool = False, color: RGBColor = COLOR_TEXT) -> None:
    style.font.name = FONT_NAME
    style.font.size = Pt(size_pt)
    style.font.bold = bold
    style.font.italic = italic
    style.font.color.rgb = color
    rPr = style.element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), FONT_NAME)


def configure_section_a4(section) -> None:
    section.page_width = Cm(PAGE_WIDTH_CM)
    section.page_height = Cm(PAGE_HEIGHT_CM)
    section.left_margin = Cm(MARGIN_LEFT_CM)
    section.right_margin = Cm(MARGIN_RIGHT_CM)
    section.top_margin = Cm(MARGIN_TOP_CM)
    section.bottom_margin = Cm(MARGIN_BOTTOM_CM)
    section.header_distance = Cm(1.25)
    section.footer_distance = Cm(1.25)


def set_page_border_double(section, color: str = HEX_NAVY) -> None:
    sectPr = section._sectPr
    for existing in sectPr.findall(qn("w:pgBorders")):
        sectPr.remove(existing)
    pgBorders = OxmlElement("w:pgBorders")
    pgBorders.set(qn("w:offsetFrom"), "page")
    for side in ("top", "left", "bottom", "right"):
        border = OxmlElement(f"w:{side}")
        border.set(qn("w:val"), "double")
        border.set(qn("w:sz"), "12")
        border.set(qn("w:space"), "24")
        border.set(qn("w:color"), color)
        pgBorders.append(border)
    sectPr.append(pgBorders)


def clear_page_border(section) -> None:
    sectPr = section._sectPr
    for existing in sectPr.findall(qn("w:pgBorders")):
        sectPr.remove(existing)


def set_page_number_format(section, fmt: str = "decimal", start: Optional[int] = None) -> None:
    sectPr = section._sectPr
    for existing in sectPr.findall(qn("w:pgNumType")):
        sectPr.remove(existing)
    pgNumType = OxmlElement("w:pgNumType")
    pgNumType.set(qn("w:fmt"), fmt)
    if start is not None:
        pgNumType.set(qn("w:start"), str(start))
    sectPr.append(pgNumType)


def add_field(paragraph, field_instr: str, size_pt: float = 12.0, color: RGBColor = COLOR_MUTED) -> None:
    run_begin = paragraph.add_run()
    set_run_font(run_begin, size_pt=size_pt, color=color)
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    run_begin._r.append(fld_begin)

    run_instr = paragraph.add_run()
    set_run_font(run_instr, size_pt=size_pt, color=color)
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f" {field_instr} "
    run_instr._r.append(instr)

    run_sep = paragraph.add_run()
    set_run_font(run_sep, size_pt=size_pt, color=color)
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    run_sep._r.append(fld_sep)

    run_end = paragraph.add_run()
    set_run_font(run_end, size_pt=size_pt, color=color)
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run_end._r.append(fld_end)


def set_paragraph_bottom_border(paragraph, color: str = HEX_BORDER, sz: str = "6") -> None:
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), sz)
    bottom.set(qn("w:space"), "4")
    bottom.set(qn("w:color"), color)
    pBdr.append(bottom)
    pPr.append(pBdr)


def set_paragraph_top_border(paragraph, color: str = "CBD5E1", sz: str = "4") -> None:
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    top = OxmlElement("w:top")
    top.set(qn("w:val"), "single")
    top.set(qn("w:sz"), sz)
    top.set(qn("w:space"), "4")
    top.set(qn("w:color"), color)
    pBdr.append(top)
    pPr.append(pBdr)


def enable_update_fields_on_open(doc: Document) -> None:
    settings = doc.settings.element
    existing = settings.find(qn("w:updateFields"))
    if existing is None:
        update_fields = OxmlElement("w:updateFields")
        update_fields.set(qn("w:val"), "true")
        settings.append(update_fields)
    else:
        existing.set(qn("w:val"), "true")


def configure_styles(doc: Document) -> None:
    normal = doc.styles["Normal"]
    apply_style_tnr(normal, 13.0, bold=False, italic=False, color=COLOR_TEXT)
    normal.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    normal.paragraph_format.line_spacing = 1.3
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

    h1 = doc.styles["Heading 1"]
    apply_style_tnr(h1, 16.0, bold=True, color=COLOR_NAVY)
    h1.paragraph_format.space_before = Pt(4)
    h1.paragraph_format.space_after = Pt(10)
    h1.paragraph_format.line_spacing = 1.2
    h1.paragraph_format.keep_with_next = True

    h2 = doc.styles["Heading 2"]
    apply_style_tnr(h2, 14.0, bold=True, color=COLOR_SUBNAVY)
    h2.paragraph_format.space_before = Pt(12)
    h2.paragraph_format.space_after = Pt(6)
    h2.paragraph_format.line_spacing = 1.2
    h2.paragraph_format.keep_with_next = True

    h3 = doc.styles["Heading 3"]
    apply_style_tnr(h3, 13.0, bold=True, italic=True, color=COLOR_TEXT)
    h3.paragraph_format.space_before = Pt(8)
    h3.paragraph_format.space_after = Pt(4)
    h3.paragraph_format.keep_with_next = True

    # Dedicated styles for Figure & Table captions so Word TOC \t auto-generates page numbers
    fig_style = doc.styles.add_style("FigureCaption", WD_STYLE_TYPE.PARAGRAPH)
    apply_style_tnr(fig_style, 12.0, bold=False, italic=True, color=COLOR_TEXT)
    fig_style.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fig_style.paragraph_format.line_spacing = 1.2
    fig_style.paragraph_format.space_before = Pt(2)
    fig_style.paragraph_format.space_after = Pt(12)

    tbl_style = doc.styles.add_style("TableCaption", WD_STYLE_TYPE.PARAGRAPH)
    apply_style_tnr(tbl_style, 13.0, bold=True, italic=False, color=COLOR_NAVY)
    tbl_style.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    tbl_style.paragraph_format.line_spacing = 1.25
    tbl_style.paragraph_format.space_before = Pt(8)
    tbl_style.paragraph_format.space_after = Pt(4)
    tbl_style.paragraph_format.keep_with_next = True

    def ensure_toc_style(
        style_name: str,
        style_id: str,
        size_pt: float,
        bold: bool,
        color: RGBColor,
        left_indent_cm: float,
        space_before: float,
        space_after: float,
        line_spacing: float,
    ):
        try:
            st = doc.styles[style_name]
        except KeyError:
            st = doc.styles.add_style(style_name, WD_STYLE_TYPE.PARAGRAPH)
            st.element.set(qn("w:styleId"), style_id)
            st.element.set(qn("w:customStyle"), "0")
        apply_style_tnr(st, size_pt, bold=bold, color=color)
        st.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
        st.paragraph_format.line_spacing = line_spacing
        st.paragraph_format.space_before = Pt(space_before)
        st.paragraph_format.space_after = Pt(space_after)
        st.paragraph_format.left_indent = Cm(left_indent_cm)
        st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        st.paragraph_format.tab_stops.add_tab_stop(
            Cm(CONTENT_WIDTH_CM), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS
        )

    ensure_toc_style("toc 1", "TOC1", 11.5, True, COLOR_NAVY, 0.0, 3.0, 1.0, 1.08)
    ensure_toc_style("toc 2", "TOC2", 11.0, False, COLOR_TEXT, 0.55, 0.0, 0.8, 1.06)
    ensure_toc_style("toc 3", "TOC3", 11.5, False, COLOR_TEXT, 0.0, 1.5, 2.0, 1.15)


def clean_inline_markdown_plain(text: str) -> str:
    text = text.replace(r"$\rightarrow$", "→")
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = text.replace("`", "")
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"(?<!\*)\*([^*]+?)\*(?!\*)", r"\1", text)
    return text.strip()


INLINE_TOKEN_RE = re.compile(
    r"(`[^`]+`|\*\*.*?\*\*|\[[^\]]+\]\([^)]+\)|(?<!\*)\*(?!\s)[^*]+?(?<!\s)\*(?!\*))"
)


def append_inline_runs(
    paragraph,
    text: str,
    size_pt: float = 13.0,
    base_bold: bool = False,
    base_italic: bool = False,
    base_color: RGBColor = COLOR_TEXT,
) -> None:
    text = text.replace(r"$\rightarrow$", "→")
    pos = 0
    for match in INLINE_TOKEN_RE.finditer(text):
        start, end = match.span()
        if start > pos:
            r = paragraph.add_run(text[pos:start])
            set_run_font(r, size_pt=size_pt, bold=base_bold, italic=base_italic, color=base_color)
        token = match.group(0)
        if token.startswith("`") and token.endswith("`"):
            r = paragraph.add_run(token[1:-1])
            set_run_font(r, size_pt=size_pt, bold=base_bold, italic=base_italic, color=base_color)
        elif token.startswith("**") and token.endswith("**"):
            append_inline_runs(
                paragraph,
                token[2:-2],
                size_pt=size_pt,
                base_bold=True,
                base_italic=base_italic,
                base_color=base_color,
            )
        elif token.startswith("[") and "](" in token and token.endswith(")"):
            m_link = re.match(r"^\[([^\]]+)\]\(([^)]+)\)$", token)
            label = m_link.group(1) if m_link else token
            append_inline_runs(
                paragraph,
                label,
                size_pt=size_pt,
                base_bold=base_bold,
                base_italic=base_italic,
                base_color=base_color,
            )
        elif token.startswith("*") and token.endswith("*"):
            append_inline_runs(
                paragraph,
                token[1:-1],
                size_pt=size_pt,
                base_bold=base_bold,
                base_italic=True,
                base_color=base_color,
            )
        else:
            r = paragraph.add_run(token)
            set_run_font(r, size_pt=size_pt, bold=base_bold, italic=base_italic, color=base_color)
        pos = end

    if pos < len(text):
        r = paragraph.add_run(text[pos:])
        set_run_font(r, size_pt=size_pt, bold=base_bold, italic=base_italic, color=base_color)


def set_cell_shading(cell, fill_hex: str) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    for existing in tcPr.findall(qn("w:shd")):
        tcPr.remove(existing)
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top: int = 80, bottom: int = 80, left: int = 110, right: int = 110) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    for existing in tcPr.findall(qn("w:tcMar")):
        tcPr.remove(existing)
    tcMar = OxmlElement("w:tcMar")
    for side, val in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table, border_color: str = HEX_BORDER, outer_color: str = HEX_NAVY) -> None:
    tblPr = table._tbl.tblPr
    for existing in tblPr.findall(qn("w:tblBorders")):
        tblPr.remove(existing)
    tblBorders = parse_xml(
        f"""
        <w:tblBorders {nsdecls("w")}>
            <w:top w:val="single" w:sz="8" w:space="0" w:color="{outer_color}"/>
            <w:bottom w:val="single" w:sz="8" w:space="0" w:color="{outer_color}"/>
            <w:left w:val="single" w:sz="6" w:space="0" w:color="{outer_color}"/>
            <w:right w:val="single" w:sz="6" w:space="0" w:color="{outer_color}"/>
            <w:insideH w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
            <w:insideV w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
        </w:tblBorders>
        """
    )
    tblPr.append(tblBorders)


def set_table_no_borders(table) -> None:
    tblPr = table._tbl.tblPr
    for existing in tblPr.findall(qn("w:tblBorders")):
        tblPr.remove(existing)
    tblBorders = parse_xml(
        f"""
        <w:tblBorders {nsdecls("w")}>
            <w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>
            <w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>
            <w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>
            <w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>
            <w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>
            <w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        </w:tblBorders>
        """
    )
    tblPr.append(tblBorders)


def set_table_fixed_layout(table, col_widths_cm: List[float]) -> None:
    tblPr = table._tbl.tblPr
    for existing in tblPr.findall(qn("w:tblLayout")):
        tblPr.remove(existing)
    tblLayout = OxmlElement("w:tblLayout")
    tblLayout.set(qn("w:type"), "fixed")
    tblPr.append(tblLayout)

    total_dxa = int(round(sum(col_widths_cm) * 567))
    for existing in tblPr.findall(qn("w:tblW")):
        tblPr.remove(existing)
    tblW = OxmlElement("w:tblW")
    tblW.set(qn("w:w"), str(total_dxa))
    tblW.set(qn("w:type"), "dxa")
    tblPr.append(tblW)

    tblGrid = table._tbl.tblGrid
    if tblGrid is not None:
        table._tbl.remove(tblGrid)
    new_grid = OxmlElement("w:tblGrid")
    for w_cm in col_widths_cm:
        gc = OxmlElement("w:gridCol")
        gc.set(qn("w:w"), str(int(round(w_cm * 567))))
        new_grid.append(gc)
    table._tbl.insert(1, new_grid)

    for row in table.rows:
        for idx, w_cm in enumerate(col_widths_cm):
            cell = row.cells[idx]
            tcPr = cell._tc.get_or_add_tcPr()
            for existing in tcPr.findall(qn("w:tcW")):
                tcPr.remove(existing)
            tcW = OxmlElement("w:tcW")
            tcW.set(qn("w:w"), str(int(round(w_cm * 567))))
            tcW.set(qn("w:type"), "dxa")
            tcPr.append(tcW)


def set_row_cant_split(row) -> None:
    trPr = row._tr.get_or_add_trPr()
    if trPr.find(qn("w:cantSplit")) is None:
        trPr.append(OxmlElement("w:cantSplit"))


def set_row_header(row) -> None:
    trPr = row._tr.get_or_add_trPr()
    if trPr.find(qn("w:tblHeader")) is None:
        trPr.append(OxmlElement("w:tblHeader"))


def compute_table_col_widths(headers: List[str], rows: List[List[str]]) -> List[float]:
    ncols = len(headers)
    if ncols == 0:
        return []
    weights: List[float] = []
    for c in range(ncols):
        h_len = len(clean_inline_markdown_plain(headers[c]))
        cell_lens = [
            max((len(clean_inline_markdown_plain(part)) for part in re.split(r"<br\s*/?>", r[c])), default=0)
            if c < len(r)
            else 0
            for r in rows
        ]
        avg_len = (sum(cell_lens) / len(cell_lens)) if cell_lens else h_len
        max_len = max(cell_lens, default=h_len)
        score = max(h_len * 0.9, avg_len * 0.85 + max_len * 0.25, 6.0)
        score = min(score, 120.0)
        weights.append(score)

    total_w = sum(weights)
    raw = [CONTENT_WIDTH_CM * (w / total_w) for w in weights]
    min_w = 1.6 if ncols >= 5 else 2.2
    widths = [max(min_w, w) for w in raw]
    scale = CONTENT_WIDTH_CM / sum(widths)
    widths = [round(w * scale, 2) for w in widths]
    diff = round(CONTENT_WIDTH_CM - sum(widths), 2)
    widest_idx = max(range(ncols), key=lambda i: widths[i])
    widths[widest_idx] = round(widths[widest_idx] + diff, 2)
    return widths


def build_cover_page(doc: Document) -> None:
    section = doc.sections[0]
    configure_section_a4(section)
    set_page_border_double(section, color=HEX_NAVY)

    def add_centered(
        text: str,
        size: float,
        bold: bool = False,
        italic: bool = False,
        color: RGBColor = COLOR_TEXT,
        space_before: float = 0,
        space_after: float = 4,
    ):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.line_spacing = 1.2
        p.paragraph_format.space_before = Pt(space_before)
        p.paragraph_format.space_after = Pt(space_after)
        r = p.add_run(text)
        set_run_font(r, size_pt=size, bold=bold, italic=italic, color=color)
        return p

    add_centered("[TÊN TRƯỜNG ĐẠI HỌC / HỌC VIỆN]", 13.5, bold=True, color=COLOR_NAVY, space_before=2, space_after=2)
    add_centered("[TÊN KHOA / VIỆN CHUYÊN NGÀNH]", 13.5, bold=True, color=COLOR_NAVY, space_before=0, space_after=3)
    add_centered("────────── ❖ ──────────", 11.5, bold=False, color=COLOR_SUBNAVY, space_before=0, space_after=14)

    add_centered("BÁO CÁO ĐỒ ÁN MÔN HỌC", 15, bold=True, color=COLOR_TEXT, space_before=4, space_after=3)
    add_centered("MÔN HỌC: PHÁT TRIỂN ỨNG DỤNG ĐA NỀN TẢNG", 13.5, bold=True, color=COLOR_SUBNAVY, space_before=0, space_after=14)

    title_tbl = doc.add_table(rows=1, cols=1)
    title_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = title_tbl.cell(0, 0)
    set_cell_shading(cell, HEX_BOX_BG)
    set_cell_margins(cell, top=140, bottom=140, left=180, right=180)
    set_table_borders(title_tbl, border_color=HEX_NAVY, outer_color=HEX_NAVY)
    set_table_fixed_layout(title_tbl, [15.2])

    tp1 = cell.paragraphs[0]
    tp1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tp1.paragraph_format.line_spacing = 1.2
    tp1.paragraph_format.space_before = Pt(0)
    tp1.paragraph_format.space_after = Pt(4)
    r1 = tp1.add_run("BÁO CÁO KỸ THUẬT PHẦN ỨNG DỤNG DI ĐỘNG ĐA NỀN TẢNG")
    set_run_font(r1, size_pt=15.5, bold=True, color=COLOR_NAVY)

    tp2 = cell.add_paragraph()
    tp2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tp2.paragraph_format.line_spacing = 1.25
    tp2.paragraph_format.space_before = Pt(2)
    tp2.paragraph_format.space_after = Pt(6)
    r2 = tp2.add_run("HỆ THỐNG QUẢN LÝ KHÁM CHỮA BỆNH VÀ THEO DÕI\nBỆNH MÀY ĐAY — DrMayDayMobile")
    set_run_font(r2, size_pt=17.5, bold=True, color=COLOR_SUBNAVY)

    tp3 = cell.add_paragraph()
    tp3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tp3.paragraph_format.line_spacing = 1.15
    tp3.paragraph_format.space_before = Pt(2)
    tp3.paragraph_format.space_after = Pt(0)
    r3 = tp3.add_run(
        "React Native 0.88.1 (New Architecture + Hermes + Nitro) · Warm Paper & Ink V3 · Android & iOS"
    )
    set_run_font(r3, size_pt=11.5, italic=True, color=COLOR_MUTED)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(12)
    sp.paragraph_format.space_after = Pt(4)

    info_rows = [
        ("Giảng viên hướng dẫn:", "[Học hàm, Học vị, Họ và tên Giảng viên hướng dẫn]"),
        ("Sinh viên thực hiện:", "1. [Họ và tên SV 1] — MSSV: [Mã SV] (Dev 1)"),
        ("", "2. [Họ và tên SV 2] — MSSV: [Mã SV] (Dev 2)"),
        ("", "3. [Họ và tên SV 3] — MSSV: [Mã SV] (Dev 3)"),
        ("", "4. [Họ và tên SV 4] — MSSV: [Mã SV] (Dev 4)"),
        ("", "5. [Họ và tên SV 5] — MSSV: [Mã SV] (Dev 5)"),
        ("Lớp / Nhóm:", "[Tên lớp — Mã nhóm]"),
        ("Học kỳ / Năm học:", "[Học kỳ ... — Năm học 202... - 202...]"),
        ("Mốc mã nguồn đối soát:", "Nhánh main (commit e107d69 — đối soát ngày 15/12/2026)"),
    ]
    info_tbl = doc.add_table(rows=len(info_rows), cols=2)
    info_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_no_borders(info_tbl)
    set_table_fixed_layout(info_tbl, [5.1, 10.1])

    for idx, (label, val) in enumerate(info_rows):
        row = info_tbl.rows[idx]
        set_row_cant_split(row)
        c0, c1 = row.cells[0], row.cells[1]
        set_cell_margins(c0, top=32, bottom=32, left=50, right=50)
        set_cell_margins(c1, top=32, bottom=32, left=50, right=50)

        p0 = c0.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p0.paragraph_format.line_spacing = 1.15
        p0.paragraph_format.space_after = Pt(1)
        r0 = p0.add_run(label)
        set_run_font(r0, size_pt=12.5, bold=True, color=COLOR_NAVY)

        p1 = c1.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p1.paragraph_format.line_spacing = 1.15
        p1.paragraph_format.space_after = Pt(1)
        is_placeholder = "[" in val
        r1 = p1.add_run(val)
        set_run_font(r1, size_pt=12.5, italic=is_placeholder, color=COLOR_MUTED if is_placeholder else COLOR_TEXT)

    sp2 = doc.add_paragraph()
    sp2.paragraph_format.space_before = Pt(18)
    sp2.paragraph_format.space_after = Pt(0)
    add_centered("[TỈNH / THÀNH PHỐ], THÁNG 12 NĂM 2026", 13, bold=True, color=COLOR_NAVY, space_before=0, space_after=0)


def setup_footer_page_number(
    section, fmt: str = "decimal", start: Optional[int] = None, show_header: bool = False
) -> None:
    section.header.is_linked_to_previous = False
    section.footer.is_linked_to_previous = False
    set_page_number_format(section, fmt=fmt, start=start)

    hp = section.header.paragraphs[0]
    hp.text = ""
    if show_header:
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hp.paragraph_format.space_after = Pt(4)
        hr = hp.add_run("Báo cáo Phát triển Ứng dụng Đa nền tảng — DrMayDayMobile")
        set_run_font(hr, size_pt=10.5, italic=True, color=COLOR_MUTED)
        set_paragraph_bottom_border(hp, color="CBD5E1", sz="4")

    fp = section.footer.paragraphs[0]
    fp.text = ""
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fp.paragraph_format.space_before = Pt(4)
    fp.paragraph_format.space_after = Pt(0)
    set_paragraph_top_border(fp, color="CBD5E1", sz="4")
    r_pre = fp.add_run("Trang ")
    set_run_font(r_pre, size_pt=11.5, color=COLOR_MUTED)
    add_field(fp, "PAGE", size_pt=11.5, color=COLOR_MUTED)


def add_front_title(doc: Document, title: str) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(10)
    r = p.add_run(title)
    set_run_font(r, size_pt=16, bold=True, color=COLOR_NAVY)
    set_paragraph_bottom_border(p, color=HEX_NAVY, sz="8")


def add_word_toc_field(doc: Document, instr_text: str, cached_entries: List[Tuple[str, str]]) -> None:
    first_style = cached_entries[0][0] if cached_entries else "toc 3"
    p_first = doc.add_paragraph(style=first_style)

    r_begin = p_first.add_run()
    set_run_font(r_begin, size_pt=11.5)
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    fld_begin.set(qn("w:dirty"), "true")
    r_begin._r.append(fld_begin)

    r_instr = p_first.add_run()
    set_run_font(r_instr, size_pt=11.5)
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f" {instr_text} "
    r_instr._r.append(instr)

    r_sep = p_first.add_run()
    set_run_font(r_sep, size_pt=11.5)
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    r_sep._r.append(fld_sep)

    last_p = p_first
    for idx, (st_name, label) in enumerate(cached_entries):
        target_p = p_first if idx == 0 else doc.add_paragraph(style=st_name)
        r_e = target_p.add_run(label)
        set_run_font(
            r_e,
            size_pt=11.5 if st_name != "toc 2" else 11.0,
            bold=(st_name == "toc 1"),
            color=COLOR_NAVY if st_name == "toc 1" else COLOR_TEXT,
        )
        last_p = target_p

    r_end = last_p.add_run()
    set_run_font(r_end, size_pt=11.5)
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    r_end._r.append(fld_end)


def add_metadata_summary_box(doc: Document, meta_bullets: List[str]) -> None:
    if not meta_bullets:
        return
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    set_cell_shading(cell, HEX_BOX_BG)
    set_cell_margins(cell, top=100, bottom=100, left=160, right=160)
    set_table_borders(tbl, border_color=HEX_BORDER, outer_color=HEX_NAVY)
    set_table_fixed_layout(tbl, [CONTENT_WIDTH_CM])
    set_row_cant_split(tbl.rows[0])

    p_hdr = cell.paragraphs[0]
    p_hdr.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p_hdr.paragraph_format.line_spacing = 1.2
    p_hdr.paragraph_format.space_before = Pt(0)
    p_hdr.paragraph_format.space_after = Pt(5)
    rh = p_hdr.add_run("THÔNG TIN KỸ THUẬT TỔNG QUAN")
    set_run_font(rh, size_pt=12, bold=True, color=COLOR_NAVY)

    for bullet in meta_bullets:
        p = cell.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.line_spacing = 1.2
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.left_indent = Cm(0.4)
        p.paragraph_format.first_line_indent = Cm(-0.4)
        rb = p.add_run("• ")
        set_run_font(rb, size_pt=11.5, bold=True, color=COLOR_SUBNAVY)
        append_inline_runs(p, bullet, size_pt=11.5)


def add_abbreviations_table(doc: Document) -> None:
    tbl = doc.add_table(rows=1 + len(ABBREVIATIONS), cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl, border_color=HEX_BORDER, outer_color=HEX_NAVY)

    hdr = tbl.rows[0]
    set_row_header(hdr)
    set_row_cant_split(hdr)
    for idx, htxt in enumerate(("Ký hiệu / Từ viết tắt", "Diễn giải đầy đủ và ý nghĩa trong dự án")):
        cell = hdr.cells[idx]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_shading(cell, HEX_HEADER_BG)
        set_cell_margins(cell, top=65, bottom=65, left=100, right=100)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if idx == 0 else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.line_spacing = 1.15
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(htxt)
        set_run_font(r, size_pt=11.5, bold=True, color=COLOR_NAVY)

    for r_idx, (abbr, desc) in enumerate(ABBREVIATIONS):
        row = tbl.rows[r_idx + 1]
        set_row_cant_split(row)
        use_zebra = (r_idx % 2 == 1)
        for c_idx, val in enumerate((abbr, desc)):
            cell = row.cells[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            if use_zebra:
                set_cell_shading(cell, HEX_ZEBRA_BG)
            set_cell_margins(cell, top=42, bottom=42, left=90, right=90)
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if c_idx == 0 else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.line_spacing = 1.12
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(val)
            set_run_font(r, size_pt=11.0, bold=(c_idx == 0), color=COLOR_NAVY if c_idx == 0 else COLOR_TEXT)

    set_table_fixed_layout(tbl, [3.6, 12.4])


def extract_front_and_toc_data(
    md_lines: List[str],
) -> Tuple[List[str], List[str], List[Tuple[str, str]], List[Tuple[str, str]], List[Tuple[str, str]], int]:
    meta_bullets: List[str] = []
    intro_paras: List[str] = []
    headings: List[Tuple[str, str]] = []
    figures: List[Tuple[str, str]] = []
    tables: List[Tuple[str, str]] = []

    mode = "meta"
    start_chapter_idx = 0
    for idx, raw in enumerate(md_lines):
        s = raw.strip()
        if s.startswith("## Lời mở đầu"):
            mode = "intro"
            continue
        if s == "## Mục lục":
            mode = "toc"
            continue
        if s.startswith("## Chương 1"):
            start_chapter_idx = idx
            mode = "body"

        if mode == "meta" and s.startswith("- "):
            meta_bullets.append(s[2:].strip())
        elif mode == "intro" and s and s != "---":
            intro_paras.append(s)
        elif mode == "body":
            if s.startswith("## "):
                headings.append(("toc 1", clean_inline_markdown_plain(s[3:]).upper()))
            elif s.startswith("### "):
                headings.append(("toc 2", clean_inline_markdown_plain(s[4:])))
            elif re.match(r"^\*\*Bảng \d+\.\d+\.", s):
                tables.append(("toc 3", clean_inline_markdown_plain(s)))
            elif re.match(r"^\*Hình \d+[a-z]?\.", s):
                figures.append(("toc 3", clean_inline_markdown_plain(s)))

    return meta_bullets, intro_paras, headings, figures, tables, start_chapter_idx


def build_front_matter_section(
    doc: Document,
    meta_bullets: List[str],
    intro_paras: List[str],
    headings: List[Tuple[str, str]],
    figures: List[Tuple[str, str]],
    tables: List[Tuple[str, str]],
) -> None:
    sec = doc.add_section(WD_SECTION_START.NEW_PAGE)
    configure_section_a4(sec)
    clear_page_border(sec)
    setup_footer_page_number(sec, fmt="lowerRoman", start=1, show_header=False)

    # Trang i: LỜI MỞ ĐẦU & TÓM TẮT BÁO CÁO + Thông tin kỹ thuật tổng quan
    add_front_title(doc, "LỜI MỞ ĐẦU & TÓM TẮT BÁO CÁO")
    for para_text in intro_paras:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
        p.paragraph_format.line_spacing = 1.25
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(6)
        append_inline_runs(p, para_text, size_pt=12.5)
    add_metadata_summary_box(doc, meta_bullets)

    # Trang ii: MỤC LỤC (auto TOC)
    doc.add_page_break()
    add_front_title(doc, "MỤC LỤC")
    add_word_toc_field(doc, 'TOC \\o "1-2" \\h \\z \\u', headings)

    # Trang iii: DANH MỤC HÌNH ẢNH (auto TOC from FigureCaption style -> real page numbers)
    doc.add_page_break()
    add_front_title(doc, "DANH MỤC HÌNH ẢNH")
    add_word_toc_field(doc, 'TOC \\h \\z \\t "FigureCaption,3"', figures)

    # Trang iv: DANH MỤC BẢNG BIỂU (auto TOC from TableCaption style -> real page numbers)
    doc.add_page_break()
    add_front_title(doc, "DANH MỤC BẢNG BIỂU")
    add_word_toc_field(doc, 'TOC \\h \\z \\t "TableCaption,3"', tables)

    # Trang v: DANH MỤC CÁC TỪ VIẾT TẮT & THUẬT NGỮ
    doc.add_page_break()
    add_front_title(doc, "DANH MỤC CÁC TỪ VIẾT TẮT & THUẬT NGỮ")
    add_abbreviations_table(doc)


def parse_markdown_table_row(line: str) -> List[str]:
    stripped = line.strip()
    if stripped.startswith("|"):
        stripped = stripped[1:]
    if stripped.endswith("|"):
        stripped = stripped[:-1]
    return [cell.strip() for cell in stripped.split("|")]


def parse_table_alignments(sep_line: str) -> List[WD_ALIGN_PARAGRAPH]:
    cells = parse_markdown_table_row(sep_line)
    aligns: List[WD_ALIGN_PARAGRAPH] = []
    for c in cells:
        c = c.strip()
        if c.startswith(":") and c.endswith(":"):
            aligns.append(WD_ALIGN_PARAGRAPH.CENTER)
        elif c.endswith(":"):
            aligns.append(WD_ALIGN_PARAGRAPH.RIGHT)
        else:
            aligns.append(WD_ALIGN_PARAGRAPH.LEFT)
    return aligns


def add_markdown_table(doc: Document, table_lines: List[str]) -> None:
    if len(table_lines) < 2:
        return
    headers = parse_markdown_table_row(table_lines[0])
    aligns = parse_table_alignments(table_lines[1])
    data_rows = [parse_markdown_table_row(ln) for ln in table_lines[2:] if ln.strip().startswith("|")]

    ncols = len(headers)
    norm_rows = [r + [""] * (ncols - len(r)) if len(r) < ncols else r[:ncols] for r in data_rows]
    col_widths = compute_table_col_widths(headers, norm_rows)

    tbl = doc.add_table(rows=1 + len(norm_rows), cols=ncols)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl, border_color=HEX_BORDER, outer_color=HEX_NAVY)

    hdr_row = tbl.rows[0]
    set_row_header(hdr_row)
    set_row_cant_split(hdr_row)
    for c_idx, h_text in enumerate(headers):
        cell = hdr_row.cells[c_idx]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_shading(cell, HEX_HEADER_BG)
        set_cell_margins(cell, top=85, bottom=85, left=95, right=95)
        p = cell.paragraphs[0]
        p.alignment = aligns[c_idx] if c_idx < len(aligns) else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.line_spacing = 1.15
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        append_inline_runs(p, h_text, size_pt=11.5, base_bold=True, base_color=COLOR_NAVY)

    for r_idx, r_cells in enumerate(norm_rows):
        row = tbl.rows[r_idx + 1]
        set_row_cant_split(row)
        use_zebra = (r_idx % 2 == 1)
        for c_idx, cell_text in enumerate(r_cells):
            cell = row.cells[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            if use_zebra:
                set_cell_shading(cell, HEX_ZEBRA_BG)
            set_cell_margins(cell, top=70, bottom=70, left=95, right=95)

            parts = re.split(r"<br\s*/?>", cell_text)
            for p_idx, part in enumerate(parts):
                p = cell.paragraphs[0] if p_idx == 0 else cell.add_paragraph()
                p.alignment = aligns[c_idx] if c_idx < len(aligns) else WD_ALIGN_PARAGRAPH.LEFT
                p.paragraph_format.line_spacing = 1.15
                p.paragraph_format.space_before = Pt(0)
                p.paragraph_format.space_after = Pt(2 if p_idx < len(parts) - 1 else 0)
                append_inline_runs(p, part.strip(), size_pt=11.5)

    set_table_fixed_layout(tbl, col_widths)

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(6)


def add_figure_image(doc: Document, img_path: Path) -> Tuple[float, float]:
    if not img_path.exists():
        raise FileNotFoundError(f"Không tìm thấy tệp ảnh: {img_path}")
    with Image.open(img_path) as im:
        w_px, h_px = im.size
    aspect = h_px / float(w_px)
    width_cm = IMAGE_TARGET_WIDTH_CM
    height_cm = width_cm * aspect
    if height_cm > IMAGE_MAX_HEIGHT_CM:
        height_cm = IMAGE_MAX_HEIGHT_CM
        width_cm = height_cm / aspect

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.0
    p.paragraph_format.keep_with_next = True

    run = p.add_run()
    run.add_picture(str(img_path), width=Cm(width_cm))
    return width_cm, height_cm


def convert_markdown_to_docx(md_path: Path, output_docx: Path) -> dict:
    md_text = md_path.read_text(encoding="utf-8")
    md_lines = md_text.splitlines()
    md_dir = md_path.parent

    doc = Document()
    configure_styles(doc)
    enable_update_fields_on_open(doc)

    # 1. Cover page (Section 1)
    build_cover_page(doc)

    # 2. Front matter: Intro + TOC + List of Figures + List of Tables + Abbreviations (Section 2)
    meta_bullets, intro_paras, headings, figures, tables, start_chapter_idx = extract_front_and_toc_data(md_lines)
    build_front_matter_section(doc, meta_bullets, intro_paras, headings, figures, tables)

    # 3. Main Content (Section 3, Arabic page numbers starting cleanly at 1 with Chương 1)
    main_sec = doc.add_section(WD_SECTION_START.NEW_PAGE)
    configure_section_a4(main_sec)
    clear_page_border(main_sec)
    setup_footer_page_number(main_sec, fmt="decimal", start=1, show_header=True)

    stats = {
        "chapters": 0,
        "sections": 0,
        "tables": 0,
        "images": [],
    }

    i = start_chapter_idx
    n = len(md_lines)
    h1_count = 0
    in_references = False

    while i < n:
        raw_line = md_lines[i]
        stripped = raw_line.strip()

        if not stripped or stripped == "---":
            i += 1
            continue

        # Heading 1 (## Chương ... or ## Tài liệu tham khảo)
        if stripped.startswith("## "):
            h1_count += 1
            stats["chapters"] += 1
            heading_text = clean_inline_markdown_plain(stripped[3:])
            in_references = heading_text.lower().startswith("tài liệu tham khảo")
            p = doc.add_paragraph(style="Heading 1")
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.page_break_before = (h1_count > 1)
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(10)
            p.paragraph_format.keep_with_next = True
            r = p.add_run(heading_text.upper())
            set_run_font(r, size_pt=16, bold=True, color=COLOR_NAVY)
            set_paragraph_bottom_border(p, color=HEX_NAVY, sz="8")
            i += 1
            continue

        # Heading 2 (### X.Y. ...)
        if stripped.startswith("### "):
            stats["sections"] += 1
            heading_text = clean_inline_markdown_plain(stripped[4:])
            p = doc.add_paragraph(style="Heading 2")
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.keep_with_next = True
            r = p.add_run(heading_text)
            set_run_font(r, size_pt=14, bold=True, color=COLOR_SUBNAVY)
            i += 1
            continue

        # Image line
        m_img = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)$", stripped)
        if m_img:
            rel_path = m_img.group(2).strip()
            img_path = (md_dir / rel_path).resolve()
            w_cm, h_cm = add_figure_image(doc, img_path)
            stats["images"].append((img_path.name, round(w_cm, 2), round(h_cm, 2)))
            i += 1
            continue

        # Figure caption -> uses FigureCaption style (auto-indexed into DANH MỤC HÌNH ẢNH)
        if re.match(r"^\*Hình \d+[a-z]?\..*\*$", stripped):
            caption_inner = stripped[1:-1]
            p = doc.add_paragraph(style="FigureCaption")
            append_inline_runs(p, caption_inner, size_pt=12, base_italic=True, base_color=COLOR_TEXT)
            i += 1
            continue

        # Table caption -> uses TableCaption style (auto-indexed into DANH MỤC BẢNG BIỂU)
        if re.match(r"^\*\*Bảng \d+\.\d+\..*\*\*$", stripped):
            p = doc.add_paragraph(style="TableCaption")
            append_inline_runs(p, stripped, size_pt=13, base_bold=True, base_color=COLOR_NAVY)
            i += 1
            continue

        # Markdown table block
        if stripped.startswith("|") and i + 1 < n and re.match(r"^\|[\s:\-|]+\|$", md_lines[i + 1].strip()):
            tbl_lines = []
            while i < n and md_lines[i].strip().startswith("|"):
                tbl_lines.append(md_lines[i])
                i += 1
            add_markdown_table(doc, tbl_lines)
            stats["tables"] += 1
            continue

        # Unordered list item
        m_ul = re.match(r"^(\s*)[-*]\s+(.*)$", raw_line)
        m_ol = re.match(r"^(\s*)(\d+)\.\s+(.*)$", raw_line)
        if m_ul:
            indent_spaces = len(m_ul.group(1))
            content = m_ul.group(2).strip()
            level = 1 if indent_spaces >= 2 else 0
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
            p.paragraph_format.line_spacing = 1.3
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.left_indent = Cm(0.75 if level == 0 else 1.45)
            p.paragraph_format.first_line_indent = Cm(-0.45)
            bullet_char = "• " if level == 0 else "– "
            rb = p.add_run(bullet_char)
            set_run_font(rb, size_pt=13, bold=(level == 0))
            append_inline_runs(p, content, size_pt=13)
            i += 1
            continue

        # Ordered list item (or academic reference [1]..[N])
        if m_ol:
            indent_spaces = len(m_ol.group(1))
            num_str = m_ol.group(2)
            content = m_ol.group(3).strip()
            level = 1 if indent_spaces >= 2 else 0
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
            p.paragraph_format.line_spacing = 1.3
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(5 if in_references else 4)
            if in_references:
                p.paragraph_format.left_indent = Cm(1.0)
                p.paragraph_format.first_line_indent = Cm(-1.0)
                rn = p.add_run(f"[{num_str}] ")
                set_run_font(rn, size_pt=12.5, bold=True, color=COLOR_NAVY)
                append_inline_runs(p, content, size_pt=12.5)
            else:
                p.paragraph_format.left_indent = Cm(0.75 if level == 0 else 1.45)
                p.paragraph_format.first_line_indent = Cm(-0.55)
                rn = p.add_run(f"{num_str}. ")
                set_run_font(rn, size_pt=13, bold=True)
                append_inline_runs(p, content, size_pt=13)
            i += 1
            continue

        # Regular paragraph
        para_lines = [stripped]
        i += 1
        while i < n:
            nxt = md_lines[i]
            ns = nxt.strip()
            if (
                not ns
                or ns == "---"
                or ns.startswith("#")
                or ns.startswith("|")
                or ns.startswith("![")
                or re.match(r"^\s*[-*]\s+", nxt)
                or re.match(r"^\s*\d+\.\s+", nxt)
                or re.match(r"^\*Hình \d+[a-z]?\..*\*$", ns)
                or re.match(r"^\*\*Bảng \d+\.\d+\..*\*\*$", ns)
            ):
                break
            para_lines.append(ns)
            i += 1

        joined = " ".join(para_lines)
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
        p.paragraph_format.line_spacing = 1.3
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(6)
        append_inline_runs(p, joined, size_pt=13)

    output_docx.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(output_docx))
    return stats


def main() -> int:
    parser = argparse.ArgumentParser(description="Export MOBILE_TECHNICAL_REPORT.md to formatted .docx")
    parser.add_argument(
        "--input",
        default="docs/MOBILE_TECHNICAL_REPORT.md",
        help="Path to input Markdown file",
    )
    parser.add_argument(
        "--output",
        default=r"D:\DrMayDay\BaoCao_DrMayDay_Mobile.docx",
        help="Path to output .docx file",
    )
    args = parser.parse_args()

    md_path = Path(args.input).resolve()
    output_docx = Path(args.output).resolve()
    if not md_path.exists():
        print(f"ERROR: Input not found: {md_path}", file=sys.stderr)
        return 1

    stats = convert_markdown_to_docx(md_path, output_docx)
    print(f"Exported: {output_docx} ({output_docx.stat().st_size:,} bytes)")
    print(
        f"H1(Chapters+Ref): {stats['chapters']}, Sections: {stats['sections']}, "
        f"Tables: {stats['tables']}, Images: {len(stats['images'])}"
    )
    for name, w_cm, h_cm in stats["images"]:
        print(f"  - {name}: {w_cm:.2f} cm x {h_cm:.2f} cm")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
