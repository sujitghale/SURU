// Priority Queue using a Min-Heap (based on priority score, lower is better or higher? prompt says "High-priority ... before normal")
// Let's define Priority Score:
// High Priority = Higher Score.
// We need a Max-Heap if higher score is better.
// Priority Score = (Priority == 'high' ? 100 : 0) + (Waiting Time in Minutes)
// Actually, waiting time increases as time passes.
// Score = Base + Age.
// Older orders should have higher priority too? Yes.
// So:
// Score = (isHigh ? 1000 : 0) + (Now - CreatedAt)_in_minutes.

import { Order } from "@shared/schema";

interface ScoredOrder {
    order: Order;
    score: number;
}

export class OrderPriorityHeap {
    private heap: ScoredOrder[] = [];

    // Max Heap: Parent >= Children
    
    insertOrder(order: Order) {
        const score = this.calculateScore(order);
        this.heap.push({ order, score });
        this.bubbleUp(this.heap.length - 1);
    }

    getNextOrder(): Order | undefined {
        if (this.heap.length === 0) return undefined;
        
        const max = this.heap[0];
        const last = this.heap.pop();
        
        if (this.heap.length > 0 && last) {
            this.heap[0] = last;
            this.bubbleDown(0);
        }
        
        return max.order;
    }

    peek(): Order | undefined {
        return this.heap[0]?.order;
    }

    private calculateScore(order: Order): number {
        const ageMinutes = (Date.now() - new Date(order.createdAt).getTime()) / 60000;
        const priorityBonus = order.priority === 'high' ? 1000 : 0;
        return priorityBonus + ageMinutes;
    }

    private bubbleUp(index: number) {
        while (index > 0) {
            const parentIndex = Math.floor((index - 1) / 2);
            if (this.heap[parentIndex].score >= this.heap[index].score) break;
            
            [this.heap[parentIndex], this.heap[index]] = [this.heap[index], this.heap[parentIndex]];
            index = parentIndex;
        }
    }

    private bubbleDown(index: number) {
        while (true) {
            let swapIndex = null;
            const leftChild = 2 * index + 1;
            const rightChild = 2 * index + 2;
            
            if (leftChild < this.heap.length) {
                if (this.heap[leftChild].score > this.heap[index].score) {
                    swapIndex = leftChild;
                }
            }
            
            if (rightChild < this.heap.length) {
                if (
                    (swapIndex === null && this.heap[rightChild].score > this.heap[index].score) ||
                    (swapIndex !== null && this.heap[rightChild].score > this.heap[swapIndex].score)
                ) {
                    swapIndex = rightChild;
                }
            }
            
            if (swapIndex === null) break;
            
            [this.heap[index], this.heap[swapIndex]] = [this.heap[swapIndex], this.heap[index]];
            index = swapIndex;
        }
    }
    
    // Refresh scores logic (since time passes)? 
    // In a real system, we'd need to re-heapify periodically or use base creation time.
    // Using (Now - Created) means score increases uniformly for everyone. Relative order of Same-Priority items doesn't change by time passing.
    // High priority items will always stay above Normal priority items (unless Normal item waits > 1000 minutes, which is unlikely).
    // So static score calculation based on creation time is sufficient if we use:
    // Score = PriorityBonus - CreatedTimestamp (Use negative timestamp to make older items (smaller timestamp) have higher value? No.)
    // Let's stick to: PriorityBonus + (Now - Created). 
    // Since Now increases for all, (Now - CreatedA) > (Now - CreatedB) <=> -CreatedA > -CreatedB <=> CreatedA < CreatedB.
    // So effectively: Score = PriorityBonus - CreatedAtTimestamp.
    // This is stable and doesn't need re-calculation.
}
