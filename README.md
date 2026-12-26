# Retail Storefront – Task 2: Implement Cart Interactions

## Features Implemented
- **Add to Cart**: Users can add any in-stock product from the catalog to the cart.
- **Remove from Cart**: Users can remove individual items or clear the entire cart.
- **Quantity Limits**: Quantity cannot go below `1` (decreasing from 1 removes the item) and cannot exceed the product's available `stock`.
- **Calculated Subtotal**: Dynamically calculates total item count and subtotal (`price × quantity`).

## Validation Cases
| Case Type | Action | Expected Result | Observed Result |
| :--- | :--- | :--- | :--- |
| Normal Case | Add a valid product and increase quantity | Item appears in cart, quantity increments, subtotal updates accurately | Passed |
| Empty / Zero Case | Cart is empty or all items are removed | Displays "Your cart is empty", Total Items = 0, Subtotal = $0.00 | Passed |
| Constraint Violation | Try adding more than available `stock` | Blocked with warning message showing max available stock | Passed |

## Decisions & Limitations
- Data is loaded directly from `practice-data.csv` using Fetch API (requires Live Server or GitHub Pages).
- Cart state is stored in memory; refreshing the page resets the cart.
