import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';

vi.mock('@capacitor/camera', () => ({
  Camera: { checkPermissions: vi.fn().mockResolvedValue({ camera: 'granted' }) },
}));
vi.mock('@capacitor/geolocation', () => ({
  Geolocation: { checkPermissions: vi.fn().mockResolvedValue({ location: 'granted' }) },
}));
vi.mock('../../../services/SandboxService', () => ({
  default: { ensureAvailable: vi.fn().mockResolvedValue(true) },
}));
vi.mock('../../../services/MCPManager', () => ({
  default: { init: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('../../../services/LocalLLMService', () => ({
  default: { getLoadedModel: vi.fn().mockReturnValue(null) },
}));
vi.mock('../../../components/JarvisOrb', () => ({ default: () => null }));

import { CapabilityCenterPage } from '../CapabilityCenterPage';

afterEach(cleanup);

describe('CapabilityCenterPage navigation', () => {
  it('routes camera, location and notification capabilities to the Permissions page', async () => {
    const onNavigate = vi.fn();
    await act(async () => {
      render(<CapabilityCenterPage onBack={vi.fn()} onNavigate={onNavigate} />);
    });
    expect(screen.getByText('Camera and pictures')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Camera and pictures'));
    expect(onNavigate).toHaveBeenLastCalledWith('permissions');

    fireEvent.click(screen.getByText('Location'));
    expect(onNavigate).toHaveBeenLastCalledWith('permissions');

    fireEvent.click(screen.getByText('Notifications'));
    expect(onNavigate).toHaveBeenLastCalledWith('permissions');
  });

  it('still routes local AI and MCP to their own pages', async () => {
    const onNavigate = vi.fn();
    await act(async () => {
      render(<CapabilityCenterPage onBack={vi.fn()} onNavigate={onNavigate} />);
    });
    expect(screen.getByText('On-device AI')).toBeInTheDocument();

    fireEvent.click(screen.getByText('On-device AI'));
    expect(onNavigate).toHaveBeenLastCalledWith('local-ai');

    fireEvent.click(screen.getByText('MCP tools'));
    expect(onNavigate).toHaveBeenLastCalledWith('mcp');
  });
});
