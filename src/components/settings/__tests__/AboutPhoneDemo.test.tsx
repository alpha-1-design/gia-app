import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AboutPhoneDemo from '../AboutPhoneDemo';

describe('About phone demo (issue #13)', () => {
  it('starts on the home screen and can be stepped through a scripted job', () => {
    render(<AboutPhoneDemo />);
    expect(screen.getByText("What's on your mind?")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Show demo step Working'));
    expect(screen.getByText(/Working 4s/)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Show demo step Done'));
    expect(screen.getByText(/Worked for 8s/)).toBeInTheDocument();
    expect(screen.getByText(/Here's your week/)).toBeInTheDocument();
  });

  it('can play and pause the script', () => {
    render(<AboutPhoneDemo />);
    const button = screen.getByLabelText(/(Play|Pause) the GIA demo/);
    const before = button.getAttribute('aria-label');
    fireEvent.click(button);
    expect(button.getAttribute('aria-label')).not.toBe(before);
  });
});
