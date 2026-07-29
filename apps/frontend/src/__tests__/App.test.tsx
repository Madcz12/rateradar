import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';

describe('App', () => {
  it('renders the RateRadar Frontend heading', () => {
    render(<App />);
    expect(screen.getByText(/RateRadar Frontend/i)).toBeInTheDocument();
  });
});