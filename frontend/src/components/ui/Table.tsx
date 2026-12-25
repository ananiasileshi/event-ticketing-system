import type { ReactNode } from "react";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
}

interface Props<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => number;
  actions?: (row: T) => ReactNode;
}

/** A table on wide screens; one card per row on phones and tablets. */
export function Table<T>({ caption, columns, rows, rowKey, actions }: Props<T>) {
  const [first, ...rest] = columns;
  return (
    <>
      <div className="hidden overflow-hidden rounded-panel border border-line bg-surface lg:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-line text-muted">
            <tr>
              {columns.map((column) => <th key={column.header} scope="col" className="p-4 font-medium">{column.header}</th>)}
              {actions && <th scope="col" className="p-4 font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="align-top">
                {columns.map((column) => <td key={column.header} className="p-4">{column.cell(row)}</td>)}
                {actions && <td className="p-4"><div className="flex flex-wrap gap-2">{actions(row)}</div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label={caption} className="space-y-4 lg:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-panel border border-line bg-surface p-4">
            <div className="break-words">{first.cell(row)}</div>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              {rest.map((column) => (
                <div key={column.header} className="min-w-0 break-words">
                  <dt className="text-muted">{column.header}</dt>
                  <dd>{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
            {actions && <div className="mt-4 flex flex-wrap gap-2">{actions(row)}</div>}
          </li>
        ))}
      </ul>
    </>
  );
}
