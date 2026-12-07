class Product {
    constructor(id, name, category, price, stock, image) {
        this.id = id;
        this.name = name;
        this.category = category;
        this.price = price;
        this.stock = stock;
        this.image = image;
    }
}

class CartItem {
    constructor(product, quantity = 1) {
        this.product = product;
        this.quantity = quantity;
    }

    getTotal() {
        return this.product.price * this.quantity;
    }
}

class Cart {
    constructor() {
        this.items = [];

        if (!localStorage.getItem("cartInitialized")) {
            localStorage.removeItem("cart");
            localStorage.removeItem("productStock");
            localStorage.setItem("cartInitialized", "true");
        }

        const savedCart = JSON.parse(localStorage.getItem("cart")) || [];

        this.items = savedCart.map(item => {
            const product = new Product(
                item.product.id,
                item.product.name,
                item.product.category,
                item.product.price,
                item.product.stock,
                item.product.image
            );

            return new CartItem(product, item.quantity);
        });
    }

    save() {
        localStorage.setItem("cart", JSON.stringify(this.items));
        saveStock();
    }

    addProduct(product) {
        if (product.stock <= 0) return;

        const existingItem = this.items.find(
            item => item.product.id === product.id
        );

        if (existingItem) {
            existingItem.quantity++;
        } else {
            this.items.push(new CartItem(product));
        }

        product.stock--;
        this.save();
        renderProducts();
        renderCart();
    }

    changeQuantity(productId, amount) {
        const item = this.items.find(
            item => item.product.id === productId
        );

        if (!item) return;

        if (amount > 0) {
            if (item.product.stock <= 0) return;

            item.quantity++;
            item.product.stock--;
        } else {
            item.quantity--;
            item.product.stock++;

            if (item.quantity <= 0) {
                this.items = this.items.filter(
                    cartItem => cartItem.product.id !== productId
                );
            }
        }

        this.save();
        renderProducts();
        renderCart();
    }

    removeProduct(productId) {
        const item = this.items.find(
            item => item.product.id === productId
        );

        if (!item) return;

        item.product.stock += item.quantity;

        this.items = this.items.filter(
            item => item.product.id !== productId
        );

        this.save();
        renderProducts();
        renderCart();
    }

    clear(restoreStock = true) {
        if (restoreStock) {
            this.items.forEach(item => {
                item.product.stock += item.quantity;
            });
        }

        this.items = [];
        this.save();
        renderProducts();
        renderCart();
    }

    getTotal() {
        return this.items.reduce(
            (total, item) => total + item.getTotal(),
            0
        );
    }
}

let products = [];
let discountApplied = false;

const cart = new Cart();

const productsContainer = document.getElementById("products");
const cartItemsContainer = document.getElementById("cartItems");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");

function formatPrice(price) {
    return price.toFixed(2) + " AZN";
}

function saveStock() {
    const stockData = products.map(product => ({
        id: product.id,
        stock: product.stock
    }));

    localStorage.setItem("productStock", JSON.stringify(stockData));
}

function renderProducts() {
    const searchText = searchInput.value.toLowerCase();
    const selectedCategory = categoryFilter.value;

    const filteredProducts = products.filter(product => {
        const matchesName = product.name.toLowerCase().includes(searchText);
        const matchesCategory =
            selectedCategory === "All" ||
            product.category === selectedCategory;

        return matchesName && matchesCategory;
    });

    productsContainer.innerHTML = "";

    filteredProducts.forEach(product => {
        const card = document.createElement("div");
        card.className = "product-card";
        card.draggable = product.stock > 0;

        card.innerHTML = `
            <img src="${product.image}" alt="${product.name}">
            <h3>${product.name}</h3>
            <p>Category: ${product.category}</p>
            <p>Price: ${formatPrice(product.price)}</p>
            <p>Stock: ${product.stock}</p>
            <button ${product.stock === 0 ? "disabled" : ""}>
                ${product.stock === 0 ? "Out of stock" : "Add to cart"}
            </button>
        `;

        card.querySelector("button").addEventListener("click", () => {
            cart.addProduct(product);
        });

        card.addEventListener("dragstart", event => {
            event.dataTransfer.setData("productId", product.id);
        });

        productsContainer.appendChild(card);
    });
}

function renderCart() {
    cartItemsContainer.innerHTML = "";

    if (cart.items.length === 0) {
        cartItemsContainer.innerHTML = "<p>Your cart is empty.</p>";
    }

    cart.items.forEach(item => {
        const cartItem = document.createElement("div");
        cartItem.className = "cart-item";

        cartItem.innerHTML = `
            <div>
                <strong>${item.product.name}</strong>
                <p>${formatPrice(item.product.price)} × ${item.quantity}</p>
                <p>Subtotal: ${formatPrice(item.getTotal())}</p>

                <div class="quantity-controls">
                    <button class="minus" aria-label="Decrease quantity">−</button>
                    <span>${item.quantity}</span>
                    <button class="plus" ${item.product.stock === 0 ? "disabled" : ""} aria-label="Increase quantity">+</button>
                    <button class="remove-button">Remove</button>
                </div>
            </div>
        `;

        cartItem.querySelector(".minus").addEventListener("click", () => {
            cart.changeQuantity(item.product.id, -1);
        });

        cartItem.querySelector(".plus").addEventListener("click", () => {
            cart.changeQuantity(item.product.id, 1);
        });

        cartItem.querySelector(".remove-button").addEventListener("click", () => {
            cart.removeProduct(item.product.id);
        });

        cartItemsContainer.appendChild(cartItem);
    });

    const subtotal = cart.getTotal();
    const discount = discountApplied ? subtotal * 0.10 : 0;
    const total = subtotal - discount;

    document.getElementById("subtotal").textContent = formatPrice(subtotal);
    document.getElementById("discountAmount").textContent = formatPrice(discount);
    document.getElementById("total").textContent = formatPrice(total);
}

async function loadProducts() {
    try {
        const response = await fetch("products.json");

        if (!response.ok) {
            throw new Error("Could not load products.");
        }

        const data = await response.json();
        const savedStock = JSON.parse(localStorage.getItem("productStock")) || [];

        products = data.map(item => {
            const savedProduct = savedStock.find(stock => stock.id === item.id);
            const stock = savedProduct ? savedProduct.stock : item.stock;

            return new Product(
                item.id,
                item.name,
                item.category,
                item.price,
                stock,
                item.image
            );
        });

        cart.items.forEach(item => {
            const product = products.find(product => product.id === item.product.id);

            if (product) {
                item.product = product;
            }
        });

        saveStock();
        renderProducts();
        renderCart();
    } catch (error) {
        productsContainer.innerHTML =
            "<p>Products could not be loaded. Open the project with Live Server.</p>";
    }
}

searchInput.addEventListener("input", renderProducts);
categoryFilter.addEventListener("change", renderProducts);

document.getElementById("applyPromo").addEventListener("click", () => {
    const promoCode = document.getElementById("promoInput").value.trim();
    const message = document.getElementById("promoMessage");

    if (promoCode === "JS10") {
        discountApplied = true;
        message.textContent = "10% discount applied.";
    } else {
        discountApplied = false;
        message.textContent = "Invalid promo code.";
    }

    renderCart();
});

document.getElementById("clearCart").addEventListener("click", () => {
    cart.clear(true);
});

document.getElementById("cart").addEventListener("dragover", event => {
    event.preventDefault();
    event.currentTarget.classList.add("drag-over");
});

document.getElementById("cart").addEventListener("dragleave", event => {
    event.currentTarget.classList.remove("drag-over");
});

document.getElementById("cart").addEventListener("drop", event => {
    event.preventDefault();
    event.currentTarget.classList.remove("drag-over");

    const productId = Number(event.dataTransfer.getData("productId"));
    const product = products.find(item => item.id === productId);

    if (product) {
        cart.addProduct(product);
    }
});

document.getElementById("orderForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = document.getElementById("customerName").value.trim();
    const email = document.getElementById("customerEmail").value.trim();
    const address = document.getElementById("customerAddress").value.trim();
    const message = document.getElementById("orderMessage");

    if (cart.items.length === 0) {
        message.textContent = "Your cart is empty.";
        return;
    }

    if (!name || !email || !address) {
        message.textContent = "Please fill in all fields.";
        return;
    }

    message.textContent = "Your order has been placed.";

    cart.clear(false);
    event.target.reset();

    discountApplied = false;
    document.getElementById("promoInput").value = "";
    document.getElementById("promoMessage").textContent = "";

    renderCart();
});

loadProducts();
renderCart();