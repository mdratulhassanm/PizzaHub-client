# PizzaHub Client

A modern full-stack pizza ordering platform built with Next.js, React, TypeScript, and Tailwind CSS.

PizzaHub supports customer ordering, pizza customization, vendor management, order tracking, and administrative operations.

## Features

### Customer Features

- Browse pizza menus and restaurants
- View pizza details, prices, and images
- Choose pizza size and crust
- Add extra cheese, meat, and other toppings
- Order multiple pizzas with custom quantities
- Persistent shopping cart
- Apply discount coupons
- Earn loyalty points
- Track order status
- View order history
- Reorder previous purchases
- Save favorite pizzas
- Submit verified customer reviews

### Vendor Features

- Vendor dashboard
- Manage pizza listings
- Accept or reject incoming orders
- Manage preparation and delivery statuses
- Configure restaurant opening hours
- Control topping availability
- View sales and order analytics

### Admin Features

- Admin dashboard
- Manage platform operations
- Manage promotional coupons
- Moderate reported reviews
- View platform analytics

## Technology Stack

| Technology | Purpose |
|------------|---------|
| Next.js 16 | Frontend framework |
| React 19 | User interface |
| TypeScript | Type safety |
| Tailwind CSS 4 | Styling |
| Lucide React | Icons |
| Recharts | Analytics charts |
| Sonner | Notifications |
| Node.js | Backend runtime |
| Express | REST API |
| MongoDB Atlas | Database |
| Better Auth | Authentication |

## Project Repositories

Frontend:
https://github.com/mdratulhassanm/PizzaHub-client

Backend:
https://github.com/mdratulhassanm/PizzaHub-server

## Getting Started

### Requirements

- Node.js
- npm
- PizzaHub backend running locally

### Installation

Clone the frontend repository:

    git clone https://github.com/mdratulhassanm/PizzaHub-client.git

Open the project:

    cd PizzaHub-client

Install dependencies:

    npm install

### Environment Variables

Create a file named `.env.local` in the project root.

Add:

    NEXT_PUBLIC_API_URL=http://localhost:5000

Do not commit environment files containing secrets.

### Start Development Server

    npm run dev

Open http://localhost:3000

### Production Build

    npm run build

    npm run start

### Lint

    npm run lint

## Application Routes

| Route | Description |
|-------|-------------|
| / | Homepage |
| /menu | Pizza menu |
| /cart | Shopping cart |
| /favorites | Favorite pizzas |
| /track-order | Order tracking |
| /sign-in | Sign in |
| /sign-up | Sign up |
| /profile | User profile |
| /dashboard/customer | Customer dashboard |
| /dashboard/vendor | Vendor dashboard |
| /dashboard/admin | Admin dashboard |

## Order Workflow

1. Customer selects pizzas.
2. Customer chooses size, crust, and toppings.
3. Customer adds pizzas to the cart.
4. Customer reviews the order and checks out.
5. Vendor receives the order.
6. Vendor accepts and prepares the order.
7. Order status updates throughout preparation.
8. Vendor marks the order as delivered.
9. Customer can submit a verified review.

## Security

- Role-based access control
- Server-side order price validation
- Protected customer and vendor endpoints
- Verified review restrictions
- Environment variables excluded from Git

## Project Notes

- AI recommendations are not included.
- The previous 3D pizza viewer has been removed.
- GPS-based delivery tracking is not included.
- New online payment gateway integration is outside this release.
- Production integrations require separate testing.

## Author

GitHub: https://github.com/mdratulhassanm

## License

No license has been specified for this repository.
