import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';

describe('App', () => {
  it('renders the Route Quoter heading and subtitle', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /RateRadar — Route Quoter/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Get predictive shipping estimates/i),
    ).toBeInTheDocument();
  });
});