import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import OverflowMenu from '@/components/OverflowMenu';

vi.mock('vaul', () => ({
  Drawer: {
    Root: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <>{children}</> : null),
    Portal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    Overlay: () => null,
    Content: ({ children }: { children: React.ReactNode }) => <div role="dialog">{children}</div>,
    Title: ({ children, className }: { children: React.ReactNode; className?: string }) => <h2 className={className}>{children}</h2>,
  },
}));

describe('OverflowMenu', () => {
  it('ouvre le panneau sur un clic direct sans propager pointerDown/touchStart au tiroir parent', () => {
    const parentPointerDown = vi.fn();
    const parentTouchStart = vi.fn();
    const onSelect = vi.fn();

    render(
      <div onPointerDown={parentPointerDown} onTouchStart={parentTouchStart}>
        <OverflowMenu
          label="Plus d'actions"
          items={[{ label: 'Partager', onSelect }]}
        />
      </div>
    );

    const trigger = screen.getByRole('button', { name: "Plus d'actions" });
    fireEvent.pointerDown(trigger);
    fireEvent.touchStart(trigger);
    expect(parentPointerDown).not.toHaveBeenCalled();
    expect(parentTouchStart).not.toHaveBeenCalled();

    fireEvent.click(trigger);
    const item = screen.getByRole('menuitem', { name: 'Partager' });
    fireEvent.click(item);
    expect(onSelect).toHaveBeenCalledOnce();
  });
});