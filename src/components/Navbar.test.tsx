import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Navbar from './Navbar';

function renderAt(path: string) {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[path]}>
      <Navbar />
      <Routes>
        <Route path="/" element={<p>dashboard page</p>} />
        <Route path="/jobs" element={<p>jobs page</p>} />
        <Route path="/users" element={<p>users page</p>} />
        <Route path="/rate-limits" element={<p>rate limits page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return { user };
}

// jsdom applies no CSS, so the desktop links (md:flex) are always in the tree;
// the mobile menu adds a second set only while it is open.
const ACTIVE = 'bg-indigo-50';

describe('Navbar', () => {
  it('links to every page, highlights the current route and navigates on click', async () => {
    const { user } = renderAt('/jobs');

    expect(screen.getByRole('link', { name: 'API Admin' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('href', '/jobs');
    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute('href', '/users');
    expect(screen.getByRole('link', { name: 'Rate Limits' })).toHaveAttribute('href', '/rate-limits');

    expect(screen.getByText('jobs page')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jobs' })).toHaveClass(ACTIVE);
    expect(screen.getByRole('link', { name: 'Users' })).not.toHaveClass(ACTIVE);

    await user.click(screen.getByRole('link', { name: 'Rate Limits' }));

    expect(screen.getByText('rate limits page')).toBeInTheDocument();
    expect(screen.queryByText('jobs page')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rate Limits' })).toHaveClass(ACTIVE);
    expect(screen.getByRole('link', { name: 'Jobs' })).not.toHaveClass(ACTIVE);
  });

  it('opens the mobile menu from the hamburger and closes it after a link is chosen', async () => {
    const { user } = renderAt('/');

    expect(screen.getAllByRole('link', { name: 'Users' })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Toggle menu' }));
    const usersLinks = screen.getAllByRole('link', { name: 'Users' });
    expect(usersLinks).toHaveLength(2);

    await user.click(usersLinks[1]);

    expect(screen.getByText('users page')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Users' })).toHaveLength(1);
  });
});
