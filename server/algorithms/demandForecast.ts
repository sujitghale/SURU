// Simple Linear Regression for Demand Forecasting
// y = mx + c
// x = hour of day
// y = order count

export interface DataPoint {
    x: number; // Independent variable (e.g., hour)
    y: number; // Dependent variable (e.g., demand/count)
}

export function calculateLinearRegression(data: DataPoint[]) {
    const n = data.length;
    if (n === 0) return { slope: 0, intercept: 0 };

    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;

    for (const point of data) {
        sumX += point.x;
        sumY += point.y;
        sumXY += point.x * point.y;
        sumXX += point.x * point.x;
    }

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    return { slope, intercept };
}

export function predictDemand(slope: number, intercept: number, hour: number): number {
    return slope * hour + intercept;
}
