import { ScrollView, View, useWindowDimensions } from "react-native";
import { Text, cn } from "@/components/ui";
import { READER_MAX_WIDTH } from "./readerTypography";

interface ReaderTableProps {
  headers: string[];
  rows: string[][];
  /** Cell font size in dp. */
  fontSize: number;
}

/** Narrowest readable column; wider tables scroll horizontally on phones. */
const MIN_COL_WIDTH = 140;

/** Bordered table for the reader. Scrolls sideways when it can't fit the column. */
export function ReaderTable({ headers, rows, fontSize }: ReaderTableProps) {
  const { width } = useWindowDimensions();
  const available = Math.min(width - 40, READER_MAX_WIDTH);
  const cols = Math.max(headers.length, rows[0]?.length ?? 0, 1);
  const colWidth = Math.max(MIN_COL_WIDTH, Math.floor(available / cols));

  const renderRow = (cells: string[], key: string, isHeader: boolean, striped: boolean) => (
    <View
      key={key}
      className={cn(
        "flex-row",
        !isHeader && "border-t border-line dark:border-line-dark",
        isHeader && "bg-primary-tint dark:bg-primary-tint-dark",
        striped && "bg-surface-muted/50 dark:bg-surface-muted-dark/50",
      )}
    >
      {Array.from({ length: cols }).map((_, c) => (
        <View
          key={c}
          className={cn("px-3 py-2.5", c < cols - 1 && "border-r border-line dark:border-line-dark")}
          style={{ width: colWidth }}
        >
          <Text
            tone={isHeader ? "primary" : "default"}
            weight={isHeader ? "bold" : undefined}
            style={{ fontSize }}
          >
            {cells[c] ?? ""}
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <ScrollView
      horizontal
      bounces={false}
      showsHorizontalScrollIndicator={cols * colWidth > available}
      className="mb-5"
    >
      <View className="overflow-hidden rounded-control border border-line dark:border-line-dark">
        {headers.length > 0 ? renderRow(headers, "h", true, false) : null}
        {rows.map((row, r) => renderRow(row, `r${r}`, false, r % 2 === 1))}
      </View>
    </ScrollView>
  );
}
