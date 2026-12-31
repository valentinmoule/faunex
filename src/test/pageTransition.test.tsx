import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PageTransition from '@/components/PageTransition';

const mocks = vi.hoisted(() => ({ peek: vi.fn() }));
vi.mock('@/lib/shelveAnimation', () => ({ peekPendingShelve: mocks.peek }));

describe('Page transition containment', () => {
  beforeEach(() => mocks.peek.mockReturnValue(null));
  it('ne réactive pas l’entrée de Mon Faunex lorsque le vol consomme le relais', () => {
    mocks.peek.mockReturnValue({ animalName: 'Renard roux' });
    const tree = () => <MemoryRouter initialEntries={['/home']}><PageTransition><span>Page content</span></PageTransition></MemoryRouter>;
    const view = render(tree());
    expect(view.container.firstElementChild).not.toHaveClass('page-transition');
    mocks.peek.mockReturnValue(null);
    view.rerender(tree());
    expect(view.container.firstElementChild).not.toHaveClass('page-transition');
  });
  it('releases the animated wrapper only when its own entry ends', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/home']}>
        <PageTransition><span>Page content</span></PageTransition>
      </MemoryRouter>,
    );
    const wrapper = container.firstElementChild;
    expect(wrapper).toHaveClass('page-transition');
    fireEvent.animationEnd(screen.getByText('Page content'));
    expect(wrapper).toHaveClass('page-transition');
    if (!wrapper) throw new Error('Missing page wrapper');
    fireEvent.animationEnd(wrapper);
    expect(wrapper).not.toHaveClass('page-transition');
  });
});