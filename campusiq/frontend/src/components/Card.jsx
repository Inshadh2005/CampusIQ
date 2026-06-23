import { motion } from 'framer-motion';
import clsx from 'clsx';

export default function Card({
  children,
  className = '',
  hover = false,
  padding = true,
  animate = true,
  onClick,
}) {
  const Wrapper = animate ? motion.div : 'div';
  const animateProps = animate
    ? {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.2 },
      }
    : {};

  return (
    <Wrapper
      className={clsx(
        'bg-white rounded-xl border border-gray-100 shadow-sm',
        hover && 'hover:shadow-md hover:border-gray-200 transition-all duration-200 cursor-pointer',
        padding && 'p-6',
        onClick && 'cursor-pointer',
        className
      )}
      onClick={onClick}
      {...animateProps}
    >
      {children}
    </Wrapper>
  );
}

export function StatCard({ title, value, change, icon: Icon, color = 'blue', trend }) {
  const colorMap = {
    blue: 'from-campus-blue-500 to-campus-blue-600',
    purple: 'from-campus-purple-500 to-campus-purple-600',
    green: 'from-campus-green-500 to-campus-green-600',
    orange: 'from-campus-orange-500 to-campus-orange-600',
  };

  const bgMap = {
    blue: 'bg-campus-blue-50',
    purple: 'bg-campus-purple-50',
    green: 'bg-campus-green-50',
    orange: 'bg-campus-orange-50',
  };

  return (
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 font-medium">{title}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
          {change && (
            <p
              className={clsx(
                'mt-1 text-xs font-medium',
                trend === 'up' ? 'text-green-600' : trend === 'down' ? 'text-red-600' : 'text-gray-500'
              )}
            >
              {change}
            </p>
          )}
        </div>
        <div className={clsx('p-3 rounded-xl', bgMap[color])}>
          <Icon className={clsx('h-6 w-6 text-' + color + '-600')} />
        </div>
      </div>
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="text-center py-12">
      {Icon && (
        <div className="mx-auto h-12 w-12 rounded-xl bg-gray-100 flex items-center justify-center mb-4">
          <Icon className="h-6 w-6 text-gray-400" />
        </div>
      )}
      <h3 className="text-sm font-medium text-gray-900">{title}</h3>
      {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
