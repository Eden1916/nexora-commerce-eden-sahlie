const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Nexora Commerce API",
      version: "1.0.0",
      description:
        "REST API for Nexora Commerce — a multi-seller marketplace platform. " +
        "Intern: Eden Sahlie | NXT-2026-01140 | Nexora Tech Internship Program.",
    },
    servers: [{ url: "/api", description: "API (relative — works for both local and Docker/nginx)" }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter your JWT token obtained from /auth/login",
        },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            status: { type: "string", example: "error" },
            message: { type: "string", example: "Descriptive error message" },
          },
        },
        User: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string" },
            email: { type: "string", format: "email" },
            role: { type: "string", enum: ["CUSTOMER", "SELLER", "ADMIN"] },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        SellerProfile: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            userId: { type: "string", format: "uuid" },
            storeName: { type: "string" },
            description: { type: "string", nullable: true },
            approvalStatus: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] },
            approvedAt: { type: "string", format: "date-time", nullable: true },
          },
        },
        Category: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string" },
          },
        },
        Product: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string" },
            description: { type: "string", nullable: true },
            price: { type: "number", format: "decimal" },
            stock: { type: "integer" },
            imageUrl: { type: "string", nullable: true },
            status: { type: "string", enum: ["ACTIVE", "HIDDEN"] },
            category: { $ref: "#/components/schemas/Category" },
            sellerProfile: {
              type: "object",
              properties: { storeName: { type: "string" } },
            },
          },
        },
        CartItem: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            quantity: { type: "integer" },
            product: { $ref: "#/components/schemas/Product" },
          },
        },
        Cart: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            items: { type: "array", items: { $ref: "#/components/schemas/CartItem" } },
          },
        },
        OrderItem: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            quantity: { type: "integer" },
            unitPrice: { type: "number" },
            product: {
              type: "object",
              properties: {
                id: { type: "string" },
                name: { type: "string" },
                imageUrl: { type: "string", nullable: true },
              },
            },
          },
        },
        SellerOrder: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            subtotal: { type: "number" },
            deliveryStatus: { type: "string", enum: ["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"] },
            fundStatus: { type: "string", enum: ["HELD", "RELEASED", "REFUNDED"] },
            issueReportedAt: { type: "string", format: "date-time", nullable: true },
            issueReason: { type: "string", nullable: true },
            shippedAt: { type: "string", format: "date-time", nullable: true },
            deliveredAt: { type: "string", format: "date-time", nullable: true },
            orderItems: { type: "array", items: { $ref: "#/components/schemas/OrderItem" } },
          },
        },
        Order: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            shippingAddress: { type: "string" },
            totalAmount: { type: "number" },
            createdAt: { type: "string", format: "date-time" },
            sellerOrders: { type: "array", items: { $ref: "#/components/schemas/SellerOrder" } },
            payment: {
              type: "object",
              properties: {
                transactionRef: { type: "string" },
                amount: { type: "number" },
                status: { type: "string" },
                paidAt: { type: "string", format: "date-time" },
              },
            },
          },
        },
        FundTransaction: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            amount: { type: "number" },
            transactionType: { type: "string", enum: ["HOLD", "RELEASE", "REFUND"] },
            reason: { type: "string", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
    tags: [
      { name: "Auth", description: "Registration and login" },
      { name: "Seller", description: "Seller application and profile management" },
      { name: "Categories", description: "Product categories" },
      { name: "Products", description: "Product catalog and seller CRUD" },
      { name: "Cart", description: "Customer cart management" },
      { name: "Checkout", description: "Order placement" },
      { name: "Orders", description: "Customer and seller order management" },
      { name: "Admin", description: "Admin dashboard and moderation" },
    ],
  },
  apis: ["./src/routes/*.js"],
};

module.exports = swaggerJsdoc(options);
