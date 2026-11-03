import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConfirmModal from './ConfirmModal';

describe('ConfirmModal component', () => {
  const baseModal = {
    title: '¿Eliminar registro?',
    details: ['Esta acción es irreversible.'],
    confirmText: 'Sí, eliminar',
    confirmClass: 'bg-red-600',
    iconType: 'danger',
    action: vi.fn(),
  };

  it('renderiza diálogo accesible con role="dialog", aria-modal y cierra con Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<ConfirmModal modal={baseModal} onClose={onClose} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('¿Eliminar registro?')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('no cierra el modal si el usuario inició el click dentro del diálogo y soltó afuera', () => {
    const onClose = vi.fn();
    render(<ConfirmModal modal={baseModal} onClose={onClose} />);

    const dialog = screen.getByRole('dialog');
    const backdrop = dialog.parentElement;

    // Simula arrastrar selección desde adentro hacia el backdrop
    fireEvent.mouseDown(dialog);
    fireEvent.click(backdrop);

    expect(onClose).not.toHaveBeenCalled();

    // Click genuino iniciado y terminado en el backdrop sí cierra
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

