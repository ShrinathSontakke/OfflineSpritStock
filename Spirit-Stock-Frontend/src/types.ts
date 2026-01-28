export interface InventoryStats {
  totalItems: number;
  lowStock: number;
  totalValue: number;
  categories: Record<string, number>;
}

export type VariantSize = "2L" | "L" | "F" | "H" | "N" | "90" | "60" | "650" | "550" | "350";

export interface LiquorVariant {
  size: VariantSize;
  price: number;
  quantity: number;
  threshold: number;
}

export interface Liquor {
  id: string;
  name: string;
  brand: string;
  type: string;
  flavour: string;
  category: string;
  description: string;
  image: string;
  variants: LiquorVariant[];
  tags: string[];
}

// Authentication types
export interface User {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  shop_name: string;
}

export interface AuthResponse {
  access: string;
  refresh: string;
  user: User;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface OtpVerification {
  email: string;
  otp: string;
}

export interface PasswordResetOtpRequest {
  email: string;
}

export interface PasswordResetOtpResponse {
  message: string;
  email: string;
}

export interface PasswordResetConfirmRequest {
  email: string;
  otp: string;
  password: string;
  password2: string;
}

export interface PasswordResetConfirmResponse {
  message: string;
}

// Dashboard Metrics types
export interface CoreMetrics {
  period: 'weekly' | 'monthly' | 'yearly';
  total_items: number;
  low_stock_items: number;
  total_value: number;
  total_profit: number;
  revenue_growth: number;
  description: string;
}

export interface TimePeriod {
  start_date: string;
  end_date: string;
  period_type: 'weekly' | 'monthly' | 'yearly';
}

export interface TimePeriodInfo {
  current_period: TimePeriod;
  previous_period: TimePeriod;
  calculation_date: string;
  description: string;
}

export interface DashboardMetricsResponse {
  core_metrics: CoreMetrics;
  time_period: TimePeriodInfo;
}

export interface RevenueChartDataPoint {
  label: string;
  revenue: number;
  sales: number;
}

export interface RevenueChartMetadata {
  calculation_date: string;
  data_source: string;
  calculation_method: string;
  period_type: string;
  limit_used: number;
  date_range: {
    start_date: string;
    end_date: string;
  };
  description: string;
}

export interface RevenueChartResponse {
  period: string;
  data: RevenueChartDataPoint[];
  metadata: RevenueChartMetadata;
}

// Sales Trend types
export interface SalesTrendDataPoint {
  label: string;
  Brandy: number;
  "Country Liquor": number;
  "Craft Beer": number;
  Gin: number;
  "Indian Made Foreign Liquor (IMFL)": number;
  "Indian Whisky": number;
  Rum: number;
  "Scotch Whisky": number;
  Vodka: number;
  Whiskey: number;
}

export interface SalesTrendMetadata {
  calculation_date: string;
  data_source: string;
  calculation_method: string;
  period_type: string;
  limit_used: number;
  date_range: {
    start_date: string;
    end_date: string;
  };
  description: string;
}

export interface SalesTrendResponse {
  period: string;
  data: SalesTrendDataPoint[];
  categories: string[];
  metadata: SalesTrendMetadata;
}

// Inventory Distribution types
export interface InventorySummary {
  total_items: number;
  total_value: number;
  total_stock: number;
  low_stock_items: number;
  out_of_stock_items: number;
  healthy_stock_items: number;
}

export interface CategoryDistribution {
  count: number;
  value: number;
  stock: number;
  percentage: number;
}

export interface TypeDistribution {
  count: number;
  value: number;
  stock: number;
  percentage: number;
}

export interface StockAlert {
  code: string;
  size: string;
  current_stock: number;
  threshold: number;
  category: string;
}

export interface StockLevels {
  low: number;
  healthy: number;
  out: number;
}

export interface ValueDistribution {
  high_value: number;
  medium_value: number;
  low_value: number;
}

export interface StockInsights {
  stock_levels: StockLevels;
  value_distribution: ValueDistribution;
  stock_alerts: StockAlert[];
}

export interface InventoryDistributionMetadata {
  calculation_date: string;
  data_source: string;
  calculation_method: string;
  description: string;
}

export interface InventoryDistributionResponse {
  inventory_summary: InventorySummary;
  category_distribution: Record<string, CategoryDistribution>;
  type_distribution: Record<string, TypeDistribution>;
  stock_insights: StockInsights;
  metadata: InventoryDistributionMetadata;
}