import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Table, { type Column } from './Table';

interface Row {
  id: string;
  name: string;
  count: number;
}

const rows: Row[] = [
  { id: 'a', name: 'Alpha', count: 3 },
  { id: 'b', name: 'Bravo', count: 0 },
];

const columns: Column<Row>[] = [
  { header: 'Name', accessor: 'name' },
  { header: 'Count', accessor: 'count' },
  { header: 'Label', accessor: (row) => <strong>{`${row.name}:${row.id}`}</strong> },
];

describe('Table', () => {
  it('renders one header per column and one cell per column per row', () => {
    render(<Table columns={columns} data={rows} keyExtractor={(r) => r.id} />);

    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Name', 'Count', 'Label']);

    const bodyRows = screen.getAllByRole('row').slice(1);
    expect(bodyRows).toHaveLength(2);
    // Key accessors print the raw value (including 0); function accessors render their JSX.
    expect(within(bodyRows[0]).getAllByRole('cell').map((td) => td.textContent)).toEqual(['Alpha', '3', 'Alpha:a']);
    expect(within(bodyRows[1]).getAllByRole('cell').map((td) => td.textContent)).toEqual(['Bravo', '0', 'Bravo:b']);
    expect(within(bodyRows[0]).getByText('Alpha:a').tagName).toBe('STRONG');
  });

  it('shows a single full-width empty row, with the default or a custom message', () => {
    const { rerender } = render(<Table columns={columns} data={[]} keyExtractor={(r) => r.id} />);

    const cell = screen.getByRole('cell');
    expect(cell).toHaveTextContent('No data available.');
    expect(cell).toHaveAttribute('colspan', '3');

    rerender(<Table columns={columns} data={[]} keyExtractor={(r) => r.id} emptyMessage="Nothing queued." />);
    expect(screen.getByRole('cell')).toHaveTextContent('Nothing queued.');
  });

  it('calls onRowClick with the clicked row and marks rows clickable only when a handler is given', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    const { rerender } = render(<Table columns={columns} data={rows} keyExtractor={(r) => r.id} onRowClick={onRowClick} />);

    await user.click(screen.getByText('Bravo'));
    expect(onRowClick).toHaveBeenCalledExactlyOnceWith(rows[1]);
    expect(screen.getByText('Bravo').closest('tr')).toHaveClass('cursor-pointer');

    rerender(<Table columns={columns} data={rows} keyExtractor={(r) => r.id} />);
    expect(screen.getByText('Bravo').closest('tr')).not.toHaveClass('cursor-pointer');
    await user.click(screen.getByText('Bravo'));
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });
});
