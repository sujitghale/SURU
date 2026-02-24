# Algorithms in Smart Café Management System

This document explains how the two mandatory algorithms are implemented and used in the Smart Café Management System.

---

## 1. Order Prioritization Algorithm (Max-Heap)

### **What It Does**
The Order Priority Heap ensures that orders are processed in the correct priority order, with high-priority orders and older orders being handled first.

### **How It Works**

#### **Algorithm Type**: Max-Heap (Priority Queue)
- **Data Structure**: Binary Heap (Max-Heap)
- **Time Complexity**: 
  - Insert: O(log n)
  - Get Next: O(log n)
  - Peek: O(1)

#### **Priority Score Calculation**
Each order is assigned a priority score using this formula:

```
Score = PriorityBonus + AgeInMinutes

Where:
- PriorityBonus = 1000 (if priority is 'high') OR 0 (if priority is 'normal')
- AgeInMinutes = (CurrentTime - OrderCreatedTime) / 60000
```

**Example:**
- High-priority order created 5 minutes ago: Score = 1000 + 5 = 1005
- Normal-priority order created 10 minutes ago: Score = 0 + 10 = 10
- High-``priority orders always have higher scores ``than normal orders (unless a normal order waits > 1000 minutes, which is unlikely)

#### **Why Max-Heap?**
1. **Efficiency**: O(log n) insertion and extraction is optimal for dynamic order queues
2. **Real-time**: Can quickly get the next priority order without sorting all orders
3. **Scalability**: Works efficiently even with hundreds of orders
4. **Café Benefit**: Ensures VIP orders and urgent requests are handled first, improving customer satisfaction

### **Where It's Used**

#### **Backend API** (`server/routes.ts`)
```typescript
GET /api/orders/next-priority
```
- **Access**: Admin and Staff
- **Function**: Returns the next order that should be processed based on priority
- **Process**:
  1. Fetches all active orders (status: 'created' or 'preparing')
  2. Creates a new `OrderPriorityHeap` instance
  3. Inserts all active orders into the heap
  4. Returns the order with the highest priority score

#### **Frontend Usage** (`client/src/pages/staff/kitchen.tsx`)
- The kitchen queue page can use this API to highlight which order should be prepared next
- Currently, orders are displayed in columns (New Orders, Preparing, Ready to Serve)
- The algorithm ensures high-priority orders appear at the top of their respective columns

### **Real-World Application**
- **VIP Customers**: Orders marked as "high priority" are processed first
- **Old Orders**: Orders that have been waiting longer get higher priority (prevents orders from being forgotten)
- **Kitchen Efficiency**: Kitchen staff can see which order to prepare next without manually checking timestamps

---

## 2. Demand Forecasting Algorithm (Linear Regression)

### **What It Does**
Predicts future demand (number of orders) for each hour of the day based on historical order data. This helps with:
- Staff scheduling
- Inventory planning
- Peak hour identification

### **How It Works**

#### **Algorithm Type**: Simple Linear Regression
- **Formula**: `y = mx + c`
  - `y` = Predicted demand (number of orders)
  - `x` = Hour of day (0-23)
  - `m` = Slope (rate of change)
  - `c` = Intercept (base demand)

#### **Calculation Steps**

1. **Collect Historical Data**: Get order history grouped by hour
2. **Calculate Regression Parameters**:
   ```
   slope (m) = (n * Σ(xy) - Σ(x) * Σ(y)) / (n * Σ(x²) - (Σ(x))²)
   intercept (c) = (Σ(y) - slope * Σ(x)) / n
   ```
   Where:
   - `n` = number of data points
   - `x` = hour of day
   - `y` = order count for that hour

3. **Predict Demand**: For each hour (0-23), calculate:
   ```
   predictedDemand = slope * hour + intercept
   ```
   (Ensured to be non-negative: `Math.max(0, predictedDemand)`)

#### **Why Linear Regression?**
1. **Simplicity**: Easy to understand and implement
2. **No Dependencies**: Pure mathematical calculation (no ML frameworks)
3. **Fast**: O(n) complexity for calculation
4. **Interpretable**: Results are easy to explain to café managers

### **Where It's Used**

#### **Backend API** (`server/routes.ts`)
```typescript
GET /api/analytics/demand-forecast
```
- **Access**: Super Admin and Admin
- **Function**: Returns demand forecast for all 24 hours
- **Process**:
  1. Fetches historical order data grouped by hour
  2. Converts to data points: `{ x: hour, y: count }`
  3. Calculates slope and intercept using `calculateLinearRegression()`
  4. Predicts demand for each hour (0-23) using `predictDemand()`
  5. Returns: `{ slope, intercept, forecast: [{ hour, predictedDemand }] }`

#### **Frontend Usage** (`client/src/pages/admin/dashboard.tsx`)

1. **Peak Hour Display**:
   ```typescript
   const peakHour = demandForecast?.forecast?.reduce((max, item) => 
     item.predictedDemand > max.predictedDemand ? item : max
   );
   ```
   - Shows the hour with highest predicted demand
   - Displayed in the "Peak Hour" stat card

2. **Demand Chart** (Potential):
   - Can be visualized as a line chart showing predicted demand throughout the day
   - Helps identify busy periods for staff scheduling

### **Real-World Application**

1. **Staff Scheduling**:
   - Predict peak hours → Schedule more staff during those hours
   - Predict low-demand hours → Reduce staff to save costs

2. **Inventory Management**:
   - Higher predicted demand → Prepare more ingredients
   - Lower predicted demand → Reduce waste

3. **Business Planning**:
   - Identify trends (e.g., lunch rush, evening peak)
   - Plan promotions during low-demand hours
   - Optimize menu items based on demand patterns

---

## Algorithm Integration Flow

### **Order Prioritization Flow**
```
1. Order Created → Status: "created"
2. Kitchen Staff Opens Kitchen Queue
3. Frontend calls GET /api/orders/next-priority
4. Backend:
   - Fetches active orders
   - Creates OrderPriorityHeap
   - Inserts all orders
   - Returns highest priority order
5. Kitchen displays orders sorted by priority
6. Staff processes high-priority orders first
```

### **Demand Forecasting Flow**
```
1. Admin Opens Dashboard
2. Frontend calls GET /api/analytics/demand-forecast
3. Backend:
   - Fetches historical order data
   - Groups by hour
   - Calculates linear regression (slope, intercept)
   - Predicts demand for 24 hours
   - Returns forecast data
4. Frontend:
   - Displays peak hour in stat card
   - Can visualize forecast in chart
5. Admin uses insights for:
   - Staff scheduling
   - Inventory planning
   - Business decisions
```

---

## Technical Details

### **Files Location**
- **Order Priority Heap**: `server/algorithms/orderPriorityHeap.ts`
- **Demand Forecasting**: `server/algorithms/demandForecast.ts`
- **API Routes**: `server/routes.ts` (lines 477-502)
- **Frontend Hooks**: 
  - `client/src/hooks/use-orders.ts` (for nextPriority)
  - `client/src/hooks/use-analytics.ts` (for demandForecast)

### **API Endpoints**
1. `GET /api/orders/next-priority?orgId={uuid}` - Get next priority order
2. `GET /api/analytics/demand-forecast?orgId={uuid}` - Get demand forecast

### **Data Requirements**
- **Order Prioritization**: Requires orders with `priority` field ('high' | 'normal') and `createdAt` timestamp
- **Demand Forecasting**: Requires historical order data with timestamps to calculate hourly counts

---

## Limitations & Future Improvements

### **Order Priority Heap**
- **Current**: Static scoring (doesn't update as time passes)
- **Improvement**: Could refresh scores periodically or use event-driven updates
- **Enhancement**: Could consider order complexity (number of items) in priority calculation

### **Demand Forecasting**
- **Current**: Simple linear regression (assumes linear relationship)
- **Limitation**: Doesn't account for:
  - Day of week (weekends vs weekdays)
  - Seasonal trends
  - Special events
  - Weather conditions
- **Future Improvements**:
  - Multiple linear regression (include day of week, month)
  - Time series analysis
  - Machine learning models (if needed)

---

## Summary

Both algorithms are **mandatory requirements** that enhance the café management system:

1. **Order Priority Heap**: Ensures efficient order processing with O(log n) performance
2. **Demand Forecasting**: Provides data-driven insights for business optimization

They work together to create a smart, efficient café management system that prioritizes customer satisfaction and operational efficiency.

