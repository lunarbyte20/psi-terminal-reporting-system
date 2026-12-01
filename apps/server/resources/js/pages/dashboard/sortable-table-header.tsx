import { ArrowDown, ArrowDownUp, ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';

export type TableSort<Column extends string> = {
    column: Column;
    descending: boolean;
};

export function nextTableSort<Column extends string>(
    sort: TableSort<Column> | null,
    column: Column,
    descending: boolean,
): TableSort<Column> {
    return {
        column,
        descending: sort?.column === column ? !sort.descending : descending,
    };
}

export function SortableTableHeader({
    label,
    direction,
    onSort,
    numeric = false,
}: {
    label: string;
    direction?: 'ascending' | 'descending';
    onSort: () => void;
    numeric?: boolean;
}) {
    const Icon =
        direction === 'ascending'
            ? ArrowUp
            : direction === 'descending'
              ? ArrowDown
              : ArrowDownUp;

    return (
        <th
            scope="col"
            aria-sort={direction}
            className={cn(
                'px-2.5 py-1.5',
                numeric ? 'text-right' : 'text-left',
            )}
        >
            <button
                type="button"
                onClick={onSort}
                className={cn(
                    'inline-flex min-h-8 items-center gap-1 rounded-sm text-xs font-semibold normal-case hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    direction && 'text-primary',
                )}
            >
                {label}
                <Icon className="size-3" aria-hidden="true" />
            </button>
        </th>
    );
}
