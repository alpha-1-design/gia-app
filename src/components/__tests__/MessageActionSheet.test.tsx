import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MessageActionSheet } from '../MessageActionSheet';
import type { Message } from '../../store/useGiaStore';

const assistantMsg = { id: 'm1', role: 'assistant', content: 'Hello', timestamp: 1 } as unknown as Message;

describe('MessageActionSheet', () => {
  it('offers Regenerate for assistant messages and re-runs the message', () => {
    const onRetry = vi.fn();
    render(
      <MessageActionSheet
        msg={assistantMsg}
        onClose={() => {}}
        onCopy={() => {}}
        onRetry={onRetry}
        onEdit={() => {}}
        onContinue={() => {}}
        onFork={() => {}}
        onDelete={() => {}}
        onRewrite={() => {}}
        onExpand={() => {}}
        onReact={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
    expect(onRetry).toHaveBeenCalledWith('m1');
  });
});