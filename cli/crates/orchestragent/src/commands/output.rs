//! Printing for people and for programs.

use serde::Serialize;

/// Prints one JSON document, the only thing a command writes to standard output with `--json`.
pub fn json<T: Serialize>(value: &T) -> anyhow::Result<()> {
    println!("{}", serde_json::to_string_pretty(value)?);
    Ok(())
}

/// Lines of columns, each as wide as its longest cell; the first row holds the titles. Cells are printed as they are.
pub fn table<const N: usize>(rows: &[[String; N]]) -> String {
    let widths: [usize; N] = std::array::from_fn(|column| {
        rows.iter()
            .map(|row| row[column].chars().count())
            .max()
            .unwrap_or(0)
    });
    rows.iter()
        .map(|row| {
            let cells: Vec<String> = row
                .iter()
                .zip(widths)
                .map(|(cell, width)| format!("{cell:<width$}"))
                .collect();
            format!("{}\n", cells.join("  ").trim_end())
        })
        .collect()
}

/// Text written by people, made safe for a terminal: without control characters (escape sequences, new lines) and
/// without the invisible format characters that reverse or hide the text around them.
pub fn plain(text: &str) -> String {
    text.chars()
        .filter(|c| !c.is_control() && !is_invisible_format(*c))
        .collect()
}

/// Unicode categories Cf (format), Zl and Zp (line and paragraph separator).
fn is_invisible_format(c: char) -> bool {
    matches!(u32::from(c),
        0x00AD | 0x0600..=0x0605 | 0x061C | 0x06DD | 0x070F | 0x0890..=0x0891 | 0x08E2 | 0x180E
        | 0x200B..=0x200F | 0x2028..=0x202E | 0x2060..=0x2064 | 0x2066..=0x206F | 0xFEFF
        | 0xFFF9..=0xFFFB | 0x110BD | 0x110CD | 0x13430..=0x1343F | 0x1BCA0..=0x1BCA3
        | 0x1D173..=0x1D17A | 0xE0001 | 0xE0020..=0xE007F)
}

#[cfg(test)]
mod tests {
    use super::plain;

    #[test]
    fn ordinary_names_stay_as_they_are() {
        for name in ["Acme", "Xưởng Số 9", "株式会社", "R&D \"East\" 🚀"] {
            assert_eq!(plain(name), name);
        }
    }

    #[test]
    fn control_and_invisible_format_characters_are_dropped() {
        assert_eq!(plain("a\u{1b}[31mb\r\nc\u{7f}\u{9b}"), "a[31mbc");
        assert_eq!(
            plain("ab\u{202e}cd\u{2066}e\u{200b}\u{feff}\u{2028}f"),
            "abcdef"
        );
    }
}
