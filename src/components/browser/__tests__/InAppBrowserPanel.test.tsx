import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGiaStore } from '../../../store/useGiaStore';

const { navigateMock, openPreviewMock, closeMock, reloadMock, backMock, forwardMock } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  openPreviewMock: vi.fn(),
  closeMock: vi.fn(),
  reloadMock: vi.fn(),
  backMock: vi.fn(),
  forwardMock: vi.fn(),
}));

vi.mock('../../../services/GIAInAppBrowser', () => ({
  default: {
    navigate: navigateMock,
    openPreview: openPreviewMock,
    close: closeMock,
    reload: reloadMock,
    back: backMock,
    forward: forwardMock,
  },
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => false },
}));

import InAppBrowserPanel from '../InAppBrowserPanel';

describe('InAppBrowserPanel', () => {
  beforeEach(() => {
    navigateMock.mockReset().mockResolvedValue({ url: 'https://example.com/', title: 'Example', text: 'Example content' });
    openPreviewMock.mockReset().mockResolvedValue({ url: 'https://preview.example.com/', title: 'Preview', text: '' });
    closeMock.mockReset();
    reloadMock.mockReset().mockResolvedValue(undefined);
    backMock.mockReset();
    forwardMock.mockReset();
    useGiaStore.setState({
      inAppBrowser: {
        open: true,
        mode: 'reader',
        url: 'https://example.com/',
        title: 'Example',
        content: 'Example content',
        error: '',
        loading: false,
      },
      browserHistory: ['https://example.com/', 'https://two.example/'],
    });
  });

  it('renders as a full-screen sheet with a history control', () => {
    render(<InAppBrowserPanel />);

    const dialog = screen.getByRole('dialog', { name: 'In-app browser' });
    expect(dialog).toHaveClass('fixed', 'inset-0');
    expect(screen.getByRole('button', { name: 'Browser history' })).toBeInTheDocument();
  });

  it('opens history and navigates to a prior site', async () => {
    const user = userEvent.setup();
    render(<InAppBrowserPanel />);

    await user.click(screen.getByRole('button', { name: 'Browser history' }));
    expect(screen.getByText('Browser history')).toBeInTheDocument();
    expect(screen.getByText('https://two.example/')).toBeInTheDocument();

    await user.click(screen.getByText('https://two.example/'));
    expect(navigateMock).toHaveBeenCalledWith('https://two.example/');
  });

  it('clears history from the panel', async () => {
    const user = userEvent.setup();
    render(<InAppBrowserPanel />);

    await user.click(screen.getByRole('button', { name: 'Browser history' }));
    await user.click(screen.getByRole('button', { name: /clear/i }));

    expect(useGiaStore.getState().browserHistory).toEqual([]);
  });
});
