import React from 'react';

export type OrderStatus = 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

interface StatusBadgeProps {
  status: OrderStatus | string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const statusLower = status.toLowerCase();
  
  // Mapping to our CSS classes
  const badgeClass = `badge badge-${statusLower}`;

  return (
    <span className={badgeClass}>
      {status}
    </span>
  );
};
