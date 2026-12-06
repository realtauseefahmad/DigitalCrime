import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '@/pages/auth/AuthPages';
import { AuthProvider } from '@/hooks/useAuth';
import { Badge, getStatusVariant } from '@/components/ui/Badge';

describe('DCA Frontend Components', () => {
  it('renders LoginPage with DCA branding and form inputs', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByText('Digital Crime Scene Analyzer')).toBeInTheDocument();
    expect(screen.getByText('TRACE · TRIAGE · REPORT')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
  });

  it('maps forensic status values to semantic badge variants', () => {
    expect(getStatusVariant('CRITICAL')).toBe('danger');
    expect(getStatusVariant('COMPLETED')).toBe('success');
    expect(getStatusVariant('OPEN')).toBe('cyan');
    render(<Badge variant="purple">ACTIVE</Badge>);
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
  });
});
