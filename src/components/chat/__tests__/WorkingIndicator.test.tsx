import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import WorkingIndicator from '../WorkingIndicator';
import { AppearancePage } from '../../settings/AppearancePage';
import { useGiaStore } from '../../../store/useGiaStore';

afterEach(cleanup);

describe('WorkingIndicator', () => {
  it('defaults to the caret', () => {
    useGiaStore.setState({ workingIndicator: 'caret' });
    render(<WorkingIndicator phase="reasoning" />);
    expect(screen.getByText('Thinking')).toBeInTheDocument();
    expect(document.querySelector('[data-indicator="caret"]')).toBeTruthy();
  });

  it.each(['pulse', 'bars', 'spinner', 'dots', 'ellipsis', 'orbit', 'flip'] as const)('renders the %s indicator', style => {
    useGiaStore.setState({ workingIndicator: style });
    render(<WorkingIndicator phase="coding" />);
    expect(screen.getByText('Writing code')).toBeInTheDocument();
    expect(document.querySelector(`[data-indicator="${style}"]`)).toBeTruthy();
  });
});

describe('AppearancePage', () => {
  it('offers eight working indicators', () => {
    render(<AppearancePage onBack={() => {}} />);
    for (const label of ['Caret', 'Pulse', 'Bars', 'Spinner', 'Dots', 'Ellipsis', 'Orbit', 'Flip']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('switches the working indicator and font', () => {
    render(<AppearancePage onBack={() => {}} />);
    fireEvent.click(screen.getByText('Spinner'));
    expect(useGiaStore.getState().workingIndicator).toBe('spinner');
    fireEvent.click(screen.getByText('Inter'));
    expect(useGiaStore.getState().fontFamily).toBe('inter');
  });
});