import React from 'react';
import { INVENTORY_LOAN_STATUS_META } from '../../../constants/db';
import type { InventoryLoanDoc } from '../../../types/mia';
import { formatDisplayDate } from '../../../utils/conflicts';
import { Icon } from '../../../components/Icon';
import { InventoryEmptyState } from '../shared/InventoryEmptyState';

interface InventoryLoansListProps {
  loans: InventoryLoanDoc[];
  isElderAdvisor: boolean;
  onRequestReturn: (loanId: string) => void;
}

export const InventoryLoansList: React.FC<InventoryLoansListProps> = ({
  loans,
  isElderAdvisor,
  onRequestReturn,
}) => {
  return (
    <section className="flex flex-col gap-gutter-md">
      {loans.length === 0 ? (
        <InventoryEmptyState
          icon="swap_horiz"
          title="Sin préstamos registrados"
          description="Registra aquí la salida y retorno de bienes prestados a otros ministerios o hermanos."
        />
      ) : (
        loans.map((loan) => {
          const badge = INVENTORY_LOAN_STATUS_META[loan.status];
          return (
            <article
              key={loan._id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm"
            >
              <header className="flex items-start justify-between gap-gutter-sm">
                <div className="min-w-0 flex-1">
                  <h2 className="font-title text-title-md text-light-on-surface leading-snug">
                    {loan.itemKind === 'quantity' ? `${loan.quantity} ` : ''}
                    {loan.itemName}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Solicitante: {loan.borrowerName}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-label-md shrink-0 ${badge.badgeClass}`}
                >
                  <span>{loan.status}</span>
                </span>
              </header>

              {loan.notes && (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {loan.notes}
                </p>
              )}

              <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <div>
                  <p className="font-label text-label-sm text-light-outline">Fecha de salida</p>
                  <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {formatDisplayDate(loan.checkoutDate)}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-outline">Fecha de retorno</p>
                  <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {formatDisplayDate(loan.returnDate)}
                  </p>
                </div>
              </div>

              {!isElderAdvisor && loan.status === 'En préstamo' && (
                <div className="pt-gutter-xs border-t border-light-outline-variant flex justify-end">
                  <button
                    type="button"
                    onClick={() => onRequestReturn(loan._id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-success-container text-on-success-container font-label text-label-md hover:opacity-90"
                  >
                    <Icon name="assignment_return" className="text-[16px]" />
                    <span>Registrar devolución</span>
                  </button>
                </div>
              )}
            </article>
          );
        })
      )}
    </section>
  );
};
