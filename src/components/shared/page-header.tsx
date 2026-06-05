import { PageToolbar } from "@/components/shared/page-toolbar";
import { Button } from "@/components/ui/button";

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void; icon?: React.ReactNode };
  children?: React.ReactNode;
  search?: string;
  onSearchChange?: (v: string) => void;
  searchPlaceholder?: string;
  onRefresh?: () => void;
  filterPanel?: React.ReactNode;
  dateRange?: React.ReactNode;
  onExport?: () => void;
  meta?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  action,
  children,
  search,
  onSearchChange,
  searchPlaceholder,
  onRefresh,
  filterPanel,
  dateRange,
  onExport,
  meta,
}: PageHeaderProps) {
  return (
    <PageToolbar
      title={title}
      description={description}
      search={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={searchPlaceholder}
      dateRange={dateRange}
      filterPanel={filterPanel}
      onRefresh={onRefresh}
      onExport={onExport}
      meta={meta}
      actions={children}
      primaryAction={
        action ? (
          <Button size="sm" onClick={action.onClick}>
            {action.icon}
            {action.label}
          </Button>
        ) : undefined
      }
    />
  );
}
