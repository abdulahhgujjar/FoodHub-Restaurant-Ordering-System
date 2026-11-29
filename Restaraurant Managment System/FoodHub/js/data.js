/**
 * FoodHub – Data Layer & LocalStorage Persistence
 * Seeds initial categories, 35 menu items (PKR), coupons, offers,
 * sample orders, restaurant settings, and provides shared storage helpers.
 */
(function (global) {
  'use strict';

  const KEYS = {
    MENU: 'foodhub_menu_v1',
    CATEGORIES: 'foodhub_categories_v1',
    CART: 'foodhub_cart_v1',
    ORDERS: 'foodhub_orders_v1',
    USERS: 'foodhub_users_v1',
    CURRENT_USER: 'foodhub_current_user_v1',
    ADMIN_SESSION: 'foodhub_admin_session_v1',
    COUPONS: 'foodhub_coupons_v1',
    APPLIED_COUPON: 'foodhub_applied_coupon_v1',
    FAVOURITES: 'foodhub_favourites_v1',
    RECENT: 'foodhub_recent_v1',
    REVIEWS: 'foodhub_reviews_v1',
    SETTINGS: 'foodhub_settings_v1',
    CONTACT_MSGS: 'foodhub_contact_messages_v1',
    THEME: 'foodhub_theme_v1'
  };

  const DEFAULT_CATEGORIES = [
    { id: 'cat-burgers', name: 'Burgers', icon: 'fa-burger' },
    { id: 'cat-pizza', name: 'Pizza', icon: 'fa-pizza-slice' },
    { id: 'cat-sandwiches', name: 'Sandwiches', icon: 'fa-bread-slice' },
    { id: 'cat-bbq', name: 'BBQ', icon: 'fa-fire-burner' },
    { id: 'cat-pakistani', name: 'Pakistani Food', icon: 'fa-bowl-rice' },
    { id: 'cat-pasta', name: 'Pasta', icon: 'fa-utensils' },
    { id: 'cat-fastfood', name: 'Fast Food', icon: 'fa-drumstick-bite' },
    { id: 'cat-desserts', name: 'Desserts', icon: 'fa-ice-cream' },
    { id: 'cat-beverages', name: 'Beverages', icon: 'fa-mug-hot' },
    { id: 'cat-deals', name: 'Meal Deals', icon: 'fa-box-open' }
  ];

  const DEFAULT_ADDONS = [
    { id: 'extra-cheese', name: 'Extra Cheddar Cheese', price: 150 },
    { id: 'jalapenos', name: 'Pickled Jalapeños', price: 80 },
    { id: 'garlic-dip', name: 'Roasted Garlic Mayo Dip', price: 90 },
    { id: 'fries-upgrade', name: 'Side Masala Fries', price: 220 }
  ];

  const PIZZA_SIZES = [
    { label: 'Regular (9")', delta: 0 },
    { label: 'Medium (12")', delta: 450 },
    { label: 'Large (15")', delta: 900 }
  ];

  const BURGER_SIZES = [
    { label: 'Single Patty', delta: 0 },
    { label: 'Double Patty', delta: 320 }
  ];

  const DRINK_SIZES = [
    { label: 'Regular (350ml)', delta: 0 },
    { label: 'Large (500ml)', delta: 120 }
  ];

  const DEFAULT_MENU = [
    // Burgers (4)
    {
      id: 'item-1',
      name: 'FoodHub Double Smash Burger',
      category: 'Burgers',
      price: 980,
      rating: 4.9,
      popularity: 98,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/burger-smash.jpg',
      description: 'Two seared beef smash patties, melted aged cheddar, caramelized onions, house burger sauce on toasted brioche.',
      ingredients: ['Prime Beef Patty', 'Aged Cheddar', 'Brioche Bun', 'Caramelized Onions', 'House Sauce', 'Pickles'],
      allergens: ['Gluten', 'Dairy', 'Egg'],
      sizes: BURGER_SIZES,
      addons: DEFAULT_ADDONS
    },
    {
      id: 'item-2',
      name: 'Crispy Zinger Crunch Burger',
      category: 'Burgers',
      price: 760,
      rating: 4.8,
      popularity: 95,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/burger-zinger.jpg',
      description: 'Golden buttermilk crispy chicken thigh fillet topped with iceberg lettuce, smoky chipotle mayo and cheese slice.',
      ingredients: ['Crispy Chicken Thigh', 'Iceberg Lettuce', 'Chipotle Mayo', 'Cheese Slice', 'Sesame Bun'],
      allergens: ['Gluten', 'Dairy', 'Egg'],
      sizes: BURGER_SIZES,
      addons: DEFAULT_ADDONS
    },
    {
      id: 'item-3',
      name: 'Smoky Chapli Kofta Burger',
      category: 'Burgers',
      price: 890,
      rating: 4.7,
      popularity: 82,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/burger-kofta.jpg',
      description: 'Charcoal-spiced Peshawari chapli patty layered with mint chutney, red onions, and melted mozzarella.',
      ingredients: ['Spiced Beef Kofta', 'Mint Chutney', 'Mozzarella', 'Red Onion', 'Tomato', 'Brioche Bun'],
      allergens: ['Gluten', 'Dairy'],
      sizes: BURGER_SIZES,
      addons: DEFAULT_ADDONS
    },
    {
      id: 'item-4',
      name: 'Herb Lamb Tzatziki Burger',
      category: 'Burgers',
      price: 1120,
      rating: 4.6,
      popularity: 76,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/burger-lamb.jpg',
      description: 'Juicy grilled lamb patty paired with cool cucumber tzatziki, rocket leaves, and roasted garlic aioli.',
      ingredients: ['Grilled Lamb Patty', 'Cucumber Tzatziki', 'Arugula', 'Garlic Aioli', 'Artisan Bun'],
      allergens: ['Gluten', 'Dairy'],
      sizes: BURGER_SIZES,
      addons: DEFAULT_ADDONS
    },

    // Pizza (3)
    {
      id: 'item-5',
      name: 'Classic Margherita Wood-Fired',
      category: 'Pizza',
      price: 1250,
      rating: 4.7,
      popularity: 86,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/pizza-margherita.jpg',
      description: 'Hand-stretched sourdough crust baked with San Marzano tomato sauce, fresh buffalo mozzarella, and basil leaves.',
      ingredients: ['Sourdough Crust', 'San Marzano Tomato Sauce', 'Fresh Mozzarella', 'Sweet Basil', 'Olive Oil'],
      allergens: ['Gluten', 'Dairy'],
      sizes: PIZZA_SIZES,
      addons: DEFAULT_ADDONS
    },
    {
      id: 'item-6',
      name: 'Chicken Fajita Supreme Pizza',
      category: 'Pizza',
      price: 1490,
      rating: 4.9,
      popularity: 96,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/pizza-fajita.jpg',
      description: 'Marinated fajita chicken chunks, bell peppers, red onions, sweet corn, and double mozzarella over spiced marinara.',
      ingredients: ['Fajita Chicken', 'Mozzarella', 'Bell Peppers', 'Red Onions', 'Sweet Corn', 'Marinara Sauce'],
      allergens: ['Gluten', 'Dairy'],
      sizes: PIZZA_SIZES,
      addons: DEFAULT_ADDONS
    },
    {
      id: 'item-7',
      name: 'Four-Cheese & Herb Thin Crust',
      category: 'Pizza',
      price: 1380,
      rating: 4.6,
      popularity: 78,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/pizza-crust.jpg',
      description: 'Crispy thin-crust pizza loaded with mozzarella, cheddar, parmesan, feta, oregano, and garlic butter drizzle.',
      ingredients: ['Mozzarella', 'Aged Cheddar', 'Parmesan', 'Feta Cheese', 'Oregano', 'Garlic Butter'],
      allergens: ['Gluten', 'Dairy'],
      sizes: PIZZA_SIZES,
      addons: DEFAULT_ADDONS
    },

    // Sandwiches (3)
    {
      id: 'item-8',
      name: 'Triple-Decker Smoked Club Sandwich',
      category: 'Sandwiches',
      price: 780,
      rating: 4.8,
      popularity: 89,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/sandwich-club.jpg',
      description: 'Three layers of toasted bread stacked with grilled chicken, fried egg, cheddar, crisp lettuce, and seasoned fries.',
      ingredients: ['Grilled Chicken Breast', 'Fried Egg', 'Cheddar', 'Lettuce', 'Tomato', 'Toasted Pullman Bread'],
      allergens: ['Gluten', 'Dairy', 'Egg'],
      sizes: [],
      addons: DEFAULT_ADDONS
    },
    {
      id: 'item-9',
      name: 'Crispy Honey Mustard Chicken Sub',
      category: 'Sandwiches',
      price: 690,
      rating: 4.6,
      popularity: 80,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/sandwich-crispy.jpg',
      description: 'Crunchy golden chicken tenders in a warm toasted sub roll with tangy honey mustard glaze and coleslaw.',
      ingredients: ['Crispy Chicken Tenders', 'Honey Mustard', 'Slaw', 'Brioche Sub Roll', 'Pickles'],
      allergens: ['Gluten', 'Egg', 'Mustard'],
      sizes: [],
      addons: DEFAULT_ADDONS
    },
    {
      id: 'item-10',
      name: 'Philly Grilled Steak Panini',
      category: 'Sandwiches',
      price: 940,
      rating: 4.7,
      popularity: 83,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/sandwich-steak.jpg',
      description: 'Seared beef strips, sautéed mushrooms, caramelized onions, and melted provolone pressed on ciabatta.',
      ingredients: ['Beef Tenderloin Strips', 'Provolone Cheese', 'Mushrooms', 'Onions', 'Ciabatta Bread'],
      allergens: ['Gluten', 'Dairy'],
      sizes: [],
      addons: DEFAULT_ADDONS
    },

    // BBQ (4)
    {
      id: 'item-11',
      name: 'Charcoal Beef Seekh Kabab (4 Pcs)',
      category: 'BBQ',
      price: 960,
      rating: 4.9,
      popularity: 94,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/bbq-seekh.jpg',
      description: 'Hand-minced beef skewers infused with fresh coriander, green chillies, and garam masala, served with tamarind & mint chutneys.',
      ingredients: ['Minced Beef', 'Green Chillies', 'Coriander', 'Ginger Garlic', 'Garam Masala', 'Mint Chutney'],
      allergens: ['None'],
      sizes: [
        { label: '4 Skewers', delta: 0 },
        { label: '8 Skewers', delta: 850 }
      ],
      addons: DEFAULT_ADDONS.slice(2)
    },
    {
      id: 'item-12',
      name: 'Lahori Tandoori Chicken Tikka',
      category: 'BBQ',
      price: 720,
      rating: 4.8,
      popularity: 92,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/bbq-tikka.jpg',
      description: 'Quarter leg or chest piece marinated 12 hours in yogurt, red chilli, and roasted cumin, grilled over live charcoal.',
      ingredients: ['Chicken Quarter', 'Yogurt Marinade', 'Kashmiri Chilli', 'Cumin', 'Lemon Juice', 'Chaat Masala'],
      allergens: ['Dairy'],
      sizes: [
        { label: 'Leg Piece', delta: 0 },
        { label: 'Chest Piece', delta: 70 }
      ],
      addons: DEFAULT_ADDONS.slice(2)
    },
    {
      id: 'item-13',
      name: 'Malai Chicken Boti Skewers',
      category: 'BBQ',
      price: 990,
      rating: 4.8,
      popularity: 88,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/bbq-boti.jpg',
      description: 'Melt-in-your-mouth boneless chicken cubes marinated in fresh cream, white pepper, and cardamom.',
      ingredients: ['Boneless Chicken', 'Fresh Cream', 'White Pepper', 'Green Cardamom', 'Butter Baste'],
      allergens: ['Dairy'],
      sizes: [
        { label: 'Half (8 Pcs)', delta: 0 },
        { label: 'Full (16 Pcs)', delta: 890 }
      ],
      addons: DEFAULT_ADDONS.slice(2)
    },
    {
      id: 'item-14',
      name: 'Royal Sizzling BBQ Mix Grill',
      category: 'BBQ',
      price: 2450,
      rating: 4.9,
      popularity: 91,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/bbq-platter.jpg',
      description: 'Feast platter with Chicken Tikka, Malai Boti, 2 Beef Seekh Kababs, grilled tomatoes, 2 garlic naans, and raita.',
      ingredients: ['Chicken Tikka', 'Malai Boti', 'Beef Seekh Kabab', 'Garlic Naan', 'Mint Raita'],
      allergens: ['Gluten', 'Dairy'],
      sizes: [],
      addons: DEFAULT_ADDONS.slice(2)
    },

    // Pakistani Food (4)
    {
      id: 'item-15',
      name: 'Karachi Special Mutton Biryani',
      category: 'Pakistani Food',
      price: 1150,
      rating: 4.9,
      popularity: 97,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/pak-biryani.jpg',
      description: 'Fragrant aged basmati rice dum-cooked with tender spiced mutton, saffron, crispy fried onions, and potatoes.',
      ingredients: ['Basmati Rice', 'Tender Mutton', 'Saffron', 'Fried Onions', 'Aloo Bukhara', 'Mint Raita'],
      allergens: ['Dairy'],
      sizes: [
        { label: 'Single Serving', delta: 0 },
        { label: 'Double Serving', delta: 950 }
      ],
      addons: [{ id: 'extra-raita', name: 'Extra Mint Raita', price: 100 }, { id: 'shami-add', name: 'Add Beef Shami Kabab', price: 220 }]
    },
    {
      id: 'item-16',
      name: 'Makhni Chicken Boneless Handi',
      category: 'Pakistani Food',
      price: 1480,
      rating: 4.8,
      popularity: 90,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/pak-handi.jpg',
      description: 'Creamy clay-pot boneless chicken simmered in rich tomato butter gravy, crushed ginger, and aromatic fenugreek.',
      ingredients: ['Boneless Chicken', 'Fresh Cream', 'Butter', 'Tomatoes', 'Kasuri Methi', 'Ginger Juliennes'],
      allergens: ['Dairy'],
      sizes: [
        { label: 'Half Handi', delta: 0 },
        { label: 'Full Handi', delta: 1200 }
      ],
      addons: [{ id: 'garlic-naan', name: 'Add 2 Garlic Naans', price: 240 }]
    },
    {
      id: 'item-17',
      name: 'Peshawari Charsi Beef Karahi',
      category: 'Pakistani Food',
      price: 1850,
      rating: 4.8,
      popularity: 89,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/pak-karahi.jpg',
      description: 'Wok-tossed tender beef cooked on high flame with fresh vine tomatoes, black pepper, green chillies, and pure ghee.',
      ingredients: ['Beef Cubes', 'Vine Tomatoes', 'Green Chillies', 'Crushed Black Pepper', 'Ginger'],
      allergens: ['None'],
      sizes: [
        { label: 'Half Kg', delta: 0 },
        { label: 'Full Kg', delta: 1650 }
      ],
      addons: [{ id: 'roghani-naan', name: 'Add 2 Roghani Naans', price: 220 }]
    },
    {
      id: 'item-18',
      name: 'Smoked Chicken Mandi Platter',
      category: 'Pakistani Food',
      price: 1320,
      rating: 4.7,
      popularity: 81,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/pak-mandi.jpg',
      description: 'Slow-roasted spiced half chicken over aromatic Yemeni-style saffron rice with roasted nuts and red dakos salsa.',
      ingredients: ['Roasted Half Chicken', 'Mandi Spiced Rice', 'Cashews & Raisins', 'Tomato Dakos'],
      allergens: ['Tree Nuts'],
      sizes: [],
      addons: [{ id: 'extra-raita', name: 'Extra Dakos Sauce', price: 90 }]
    },

    // Pasta (3)
    {
      id: 'item-19',
      name: 'Creamy Chicken Fettuccine Alfredo',
      category: 'Pasta',
      price: 1180,
      rating: 4.8,
      popularity: 91,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/pasta-alfredo.jpg',
      description: 'Silky parmesan garlic cream sauce tossed with ribbon fettuccine, char-grilled chicken strips, and toasted garlic bread.',
      ingredients: ['Fettuccine Pasta', 'Parmesan Cream', 'Grilled Chicken', 'Garlic Bread', 'Parsley'],
      allergens: ['Gluten', 'Dairy'],
      sizes: [],
      addons: DEFAULT_ADDONS.slice(0, 3)
    },
    {
      id: 'item-20',
      name: 'Oven-Baked Beef Lasagne',
      category: 'Pasta',
      price: 1290,
      rating: 4.7,
      popularity: 85,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/pasta-lasagne.jpg',
      description: 'Layered pasta sheets baked with slow-simmered beef bolognese, velvety béchamel, and bubbling mozzarella crust.',
      ingredients: ['Lasagne Sheets', 'Beef Bolognese', 'Béchamel Sauce', 'Mozzarella', 'Oregano'],
      allergens: ['Gluten', 'Dairy'],
      sizes: [],
      addons: DEFAULT_ADDONS.slice(0, 3)
    },
    {
      id: 'item-21',
      name: 'Garden Vegetable Herb Pasta',
      category: 'Pasta',
      price: 920,
      rating: 4.5,
      popularity: 74,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/pasta-primavera.jpg',
      description: 'Penne pasta tossed with roasted bell peppers, broccoli, olives, cherry tomatoes, and light olive-herb cream sauce.',
      ingredients: ['Penne Pasta', 'Broccoli', 'Bell Peppers', 'Black Olives', 'Cherry Tomatoes', 'Parmesan'],
      allergens: ['Gluten', 'Dairy'],
      sizes: [],
      addons: DEFAULT_ADDONS.slice(0, 3)
    },

    // Fast Food (4)
    {
      id: 'item-22',
      name: 'Golden Crispy Broast (4 Pieces)',
      category: 'Fast Food',
      price: 1150,
      rating: 4.8,
      popularity: 93,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/fast-broast.jpg',
      description: 'Pressure-fried juicy spiced chicken pieces with signature crackly crust, served with bun, fries, and garlic dip.',
      ingredients: ['4 Pc Chicken', 'Crispy Spiced Batter', 'French Fries', 'Dinner Roll', 'Garlic Sauce'],
      allergens: ['Gluten', 'Dairy'],
      sizes: [
        { label: 'Quarter (2 Pcs)', delta: -450 },
        { label: 'Half (4 Pcs)', delta: 0 },
        { label: 'Full (8 Pcs)', delta: 950 }
      ],
      addons: DEFAULT_ADDONS
    },
    {
      id: 'item-23',
      name: 'Loaded Peri-Peri Masala Fries',
      category: 'Fast Food',
      price: 490,
      rating: 4.7,
      popularity: 88,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/fast-fries.jpg',
      description: 'Hand-cut crispy golden fries dusted in peri-peri spice, drizzled with warm cheddar cheese sauce and jalapeños.',
      ingredients: ['Crispy Potatoes', 'Peri-Peri Seasoning', 'Cheese Sauce', 'Jalapeños', 'Spring Onion'],
      allergens: ['Dairy'],
      sizes: [
        { label: 'Regular', delta: 0 },
        { label: 'Bucket Share', delta: 240 }
      ],
      addons: DEFAULT_ADDONS.slice(0, 3)
    },
    {
      id: 'item-24',
      name: 'Lebanese Garlic Chicken Shawarma',
      category: 'Fast Food',
      price: 540,
      rating: 4.7,
      popularity: 87,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/fast-shawarma.jpg',
      description: 'Flame-roasted chicken slices wrapped in warm pita with toum garlic paste, pickled turnips, and crispy fries.',
      ingredients: ['Roasted Chicken', 'Pita Wrap', 'Toum Garlic Sauce', 'Pickles', 'Fries'],
      allergens: ['Gluten'],
      sizes: [],
      addons: DEFAULT_ADDONS.slice(0, 3)
    },
    {
      id: 'item-25',
      name: 'Mozzarella Crunch Cheese Sticks',
      category: 'Fast Food',
      price: 590,
      rating: 4.6,
      popularity: 79,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/fast-cheese-sticks.jpg',
      description: 'Six herb-breaded mozzarella sticks fried to golden perfection and served with tangy house marinara dip.',
      ingredients: ['Mozzarella', 'Italian Breadcrumbs', 'Oregano', 'Marinara Dip'],
      allergens: ['Gluten', 'Dairy'],
      sizes: [],
      addons: DEFAULT_ADDONS.slice(2, 3)
    },

    // Desserts (4)
    {
      id: 'item-26',
      name: 'Belgian Fudge Walnut Brownie',
      category: 'Desserts',
      price: 480,
      rating: 4.9,
      popularity: 92,
      available: true,
      isVeg: true,
      isBestSeller: true,
      image: 'assets/images/dessert-brownie.jpg',
      description: 'Warm dark-chocolate fudge brownie studded with roasted walnuts and finished with rich chocolate ganache.',
      ingredients: ['70% Dark Chocolate', 'Butter', 'Walnuts', 'Cocoa', 'Vanilla Extract'],
      allergens: ['Gluten', 'Dairy', 'Egg', 'Tree Nuts'],
      sizes: [],
      addons: [{ id: 'ice-cream-scoop', name: 'Add Vanilla Ice Cream Scoop', price: 180 }]
    },
    {
      id: 'item-27',
      name: 'Molten Chocolate Lava Cake',
      category: 'Desserts',
      price: 620,
      rating: 4.9,
      popularity: 90,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/dessert-lava.jpg',
      description: 'Freshly baked chocolate cake with an oozing warm ganache center dusted with icing sugar.',
      ingredients: ['Belgian Chocolate', 'Free-Range Eggs', 'Creamery Butter', 'Flour', 'Sugar'],
      allergens: ['Gluten', 'Dairy', 'Egg'],
      sizes: [],
      addons: [{ id: 'ice-cream-scoop', name: 'Add Vanilla Ice Cream Scoop', price: 180 }]
    },
    {
      id: 'item-28',
      name: 'New York Berry Cheesecake',
      category: 'Desserts',
      price: 690,
      rating: 4.8,
      popularity: 84,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/dessert-cheesecake.jpg',
      description: 'Velvety baked cream-cheese slice on a buttery biscuit crust topped with house berry compote.',
      ingredients: ['Cream Cheese', 'Graham Crust', 'Strawberry Compote', 'Whipped Cream'],
      allergens: ['Gluten', 'Dairy', 'Egg'],
      sizes: [],
      addons: []
    },
    {
      id: 'item-29',
      name: 'Pistachio Honey Baklava (4 Pcs)',
      category: 'Desserts',
      price: 650,
      rating: 4.7,
      popularity: 77,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/dessert-baklava.jpg',
      description: 'Crisp golden phyllo pastry layers filled with crushed pistachios and soaked in fragrant blossom honey syrup.',
      ingredients: ['Phyllo Pastry', 'Roasted Pistachios', 'Pure Honey', 'Clarified Butter', 'Cardamom'],
      allergens: ['Gluten', 'Dairy', 'Tree Nuts'],
      sizes: [],
      addons: []
    },

    // Beverages (4)
    {
      id: 'item-30',
      name: 'Fresh Mint Strawberry Lemonade',
      category: 'Beverages',
      price: 340,
      rating: 4.8,
      popularity: 88,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/drink-lemonade.jpg',
      description: 'Zesty hand-squeezed lemons muddled with fresh garden mint, strawberry puree, and sparkling soda over crushed ice.',
      ingredients: ['Fresh Lemons', 'Mint Leaves', 'Strawberry Puree', 'Sparkling Water', 'Crushed Ice'],
      allergens: ['None'],
      sizes: DRINK_SIZES,
      addons: []
    },
    {
      id: 'item-31',
      name: 'Chilled Sindhri Mango Lassi',
      category: 'Beverages',
      price: 390,
      rating: 4.9,
      popularity: 91,
      available: true,
      isVeg: true,
      isBestSeller: true,
      image: 'assets/images/drink-mango-lassi.jpg',
      description: 'Creamy chilled yogurt blended with sweet Pakistani Sindhri mango pulp and a pinch of green cardamom.',
      ingredients: ['Sindhri Mango Pulp', 'Fresh Yogurt', 'Cardamom', 'Raw Honey'],
      allergens: ['Dairy'],
      sizes: DRINK_SIZES,
      addons: []
    },
    {
      id: 'item-32',
      name: 'Iced Caramel Cold Brew Coffee',
      category: 'Beverages',
      price: 460,
      rating: 4.7,
      popularity: 82,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/drink-iced-coffee.jpg',
      description: 'Double-shot arabica espresso poured over chilled milk, salted caramel syrup, and ice cubes.',
      ingredients: ['Arabica Espresso', 'Chilled Milk', 'Caramel Syrup', 'Ice'],
      allergens: ['Dairy'],
      sizes: DRINK_SIZES,
      addons: [{ id: 'extra-shot', name: 'Extra Espresso Shot', price: 120 }]
    },
    {
      id: 'item-33',
      name: 'Belgian Dark Chocolate Shake',
      category: 'Beverages',
      price: 490,
      rating: 4.8,
      popularity: 86,
      available: true,
      isVeg: true,
      isBestSeller: false,
      image: 'assets/images/drink-chocolate-shake.jpg',
      description: 'Thick gelato-spun milkshake blended with Belgian cocoa, chocolate fudge swirl, and whipped cream.',
      ingredients: ['Chocolate Gelato', 'Whole Milk', 'Belgian Cocoa', 'Whipped Cream'],
      allergens: ['Dairy'],
      sizes: DRINK_SIZES,
      addons: []
    },

    // Meal Deals (3)
    {
      id: 'item-34',
      name: 'Family Mega Feast Box (Serves 4)',
      category: 'Meal Deals',
      price: 3650,
      rating: 4.9,
      popularity: 96,
      available: true,
      isVeg: false,
      isBestSeller: true,
      image: 'assets/images/meal-deal-feast.jpg',
      description: '2 Smash Burgers, 1 Medium Fajita Pizza, 4 Chicken Tikka Skewers, Large Fries, Garlic Naan & 1.5L Drink.',
      ingredients: ['2 Beef Burgers', '1 Medium Pizza', 'Tikka Skewers', 'Large Fries', 'Garlic Naan', '1.5L Drink'],
      allergens: ['Gluten', 'Dairy', 'Egg'],
      sizes: [],
      addons: [{ id: 'extra-drink', name: 'Add Extra 1.5L Soft Drink', price: 240 }]
    },
    {
      id: 'item-35',
      name: 'Duo Zinger & Fries Saver Combo',
      category: 'Meal Deals',
      price: 1650,
      rating: 4.8,
      popularity: 93,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/deal-burger-combo.jpg',
      description: 'Two Crispy Zinger Burgers paired with two regular masala fries, garlic mayo dips, and two chilled beverages.',
      ingredients: ['2 Zinger Burgers', '2 Regular Fries', '2 Garlic Dips', '2 Cold Drinks'],
      allergens: ['Gluten', 'Dairy', 'Egg'],
      sizes: [],
      addons: DEFAULT_ADDONS.slice(0, 2)
    },
    {
      id: 'item-36',
      name: 'Executive BBQ & Mandi Solo Box',
      category: 'Meal Deals',
      price: 1450,
      rating: 4.7,
      popularity: 84,
      available: true,
      isVeg: false,
      isBestSeller: false,
      image: 'assets/images/deal-bbq-rice.jpg',
      description: 'Aromatic rice platter served with 2 Beef Seekh Kababs, Chicken Tikka quarter, mint raita, and Mint Lemonade.',
      ingredients: ['Aromatic Rice', '2 Seekh Kababs', 'Chicken Tikka', 'Mint Raita', 'Mint Lemonade'],
      allergens: ['Dairy'],
      sizes: [],
      addons: []
    }
  ];

  const DEFAULT_COUPONS = [
    { code: 'FOOD10', type: 'percent', value: 10, minOrder: 500, label: '10% Off Every Order', active: true },
    { code: 'WEEKEND15', type: 'percent', value: 15, minOrder: 1500, label: '15% Weekend Treat', active: true },
    { code: 'STUDENT20', type: 'percent', value: 20, minOrder: 800, label: '20% Student Discount', active: true },
    { code: 'FAMILY500', type: 'flat', value: 500, minOrder: 2500, label: 'Rs. 500 Off Family Orders', active: true }
  ];

  const DEFAULT_SETTINGS = {
    restaurantName: 'FoodHub',
    tagline: 'Delicious Food, Delivered to Your Door.',
    address: 'Plot 42-C, Block 6, PECHS Shahrah-e-Faisal, Karachi',
    phone: '+92 300 1234567',
    whatsappNumber: '923001234567',
    email: 'hello@foodhub-demo.pk',
    deliveryFee: 150,
    freeDeliveryAbove: 2500,
    openingHours: {
      weekdays: '11:00 AM – 11:30 PM',
      friday: '01:30 PM – 12:30 AM',
      weekend: '11:00 AM – 01:00 AM'
    }
  };

  function daysOffsetISO(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString();
  }

  const DEFAULT_ORDERS = [
    {
      id: 'FH-102401',
      customerName: 'Ayesha Siddiqui',
      phone: '0321-5551234',
      email: 'ayesha@demo.pk',
      address: 'House 18, Street 4, Gulberg III',
      city: 'Lahore',
      instructions: 'Please ring the bell gently.',
      orderType: 'Delivery',
      tableNumber: '',
      paymentMethod: 'Cash on Delivery',
      items: [
        { itemId: 'item-1', name: 'FoodHub Double Smash Burger', price: 980, qty: 2, size: 'Single Patty', addons: [] },
        { itemId: 'item-31', name: 'Chilled Sindhri Mango Lassi', price: 390, qty: 2, size: 'Regular (350ml)', addons: [] }
      ],
      subtotal: 2740,
      deliveryFee: 0,
      discount: 274,
      couponCode: 'FOOD10',
      total: 2466,
      status: 'Delivered',
      createdAt: daysOffsetISO(2)
    },
    {
      id: 'FH-102402',
      customerName: 'Hamza Tariq',
      phone: '0300-8884321',
      email: 'hamza@demo.pk',
      address: 'Apartment 5B, Clifton Block 4',
      city: 'Karachi',
      instructions: 'Extra garlic dip on the side.',
      orderType: 'Delivery',
      tableNumber: '',
      paymentMethod: 'Easypaisa (Demo)',
      items: [
        { itemId: 'item-6', name: 'Chicken Fajita Supreme Pizza', price: 1940, qty: 1, size: 'Medium (12")', addons: [] },
        { itemId: 'item-26', name: 'Belgian Fudge Walnut Brownie', price: 480, qty: 1, size: '', addons: [] }
      ],
      subtotal: 2420,
      deliveryFee: 150,
      discount: 0,
      couponCode: '',
      total: 2570,
      status: 'Preparing Your Food',
      createdAt: daysOffsetISO(0)
    },
    {
      id: 'FH-102403',
      customerName: 'Zainab Raza',
      phone: '0333-4449876',
      email: 'zainab@demo.pk',
      address: 'Takeaway Counter',
      city: 'Karachi',
      instructions: 'Less spicy biryani.',
      orderType: 'Takeaway',
      tableNumber: '',
      paymentMethod: 'JazzCash (Demo)',
      items: [
        { itemId: 'item-15', name: 'Karachi Special Mutton Biryani', price: 1150, qty: 2, size: 'Single Serving', addons: [] }
      ],
      subtotal: 2300,
      deliveryFee: 0,
      discount: 0,
      couponCode: '',
      total: 2300,
      status: 'Delivered',
      createdAt: daysOffsetISO(1)
    },
    {
      id: 'FH-102404',
      customerName: 'Bilal Ahmed',
      phone: '0345-2221199',
      email: 'bilal@demo.pk',
      address: 'Table #7',
      city: 'Karachi',
      instructions: 'Serve starters first.',
      orderType: 'Dine-in',
      tableNumber: 'T-07',
      paymentMethod: 'Credit/Debit Card (Demo)',
      items: [
        { itemId: 'item-14', name: 'Royal Sizzling BBQ Mix Grill', price: 2450, qty: 1, size: '', addons: [] }
      ],
      subtotal: 2450,
      deliveryFee: 0,
      discount: 245,
      couponCode: 'FOOD10',
      total: 2205,
      status: 'Order Confirmed',
      createdAt: daysOffsetISO(0)
    }
  ];

  /**
   * Non-cryptographic demo hash so plaintext demo passwords are never stored raw in LocalStorage.
   */
  function demoHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'demo_' + (h >>> 0).toString(16);
  }

  const DEFAULT_USERS = [
    {
      id: 'usr-demo-1',
      name: 'Sara Khan (Demo)',
      email: 'sara@foodhub.com',
      phone: '0300-7654321',
      passHash: demoHash('Demo1234'),
      createdAt: daysOffsetISO(14)
    }
  ];

  const DEFAULT_REVIEWS = {
    'item-1': [
      { author: 'Usman K.', rating: 5, text: 'Crusty brioche and crispy smash edges — easily the best burger in town!', date: '2 days ago' },
      { author: 'Maham R.', rating: 5, text: 'Arrived piping hot and loaded with cheese.', date: '5 days ago' }
    ],
    'item-15': [
      { author: 'Farhan M.', rating: 5, text: 'Authentic Karachi aroma and super tender mutton pieces.', date: '3 days ago' }
    ]
  };

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return JSON.parse(JSON.stringify(fallback));
      return JSON.parse(raw);
    } catch (e) {
      return JSON.parse(JSON.stringify(fallback));
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function ensureSeeded() {
    if (localStorage.getItem(KEYS.CATEGORIES) === null) writeStorage(KEYS.CATEGORIES, DEFAULT_CATEGORIES);
    if (localStorage.getItem(KEYS.MENU) === null) writeStorage(KEYS.MENU, DEFAULT_MENU);
    if (localStorage.getItem(KEYS.COUPONS) === null) writeStorage(KEYS.COUPONS, DEFAULT_COUPONS);
    if (localStorage.getItem(KEYS.SETTINGS) === null) writeStorage(KEYS.SETTINGS, DEFAULT_SETTINGS);
    if (localStorage.getItem(KEYS.ORDERS) === null) writeStorage(KEYS.ORDERS, DEFAULT_ORDERS);
    if (localStorage.getItem(KEYS.USERS) === null) writeStorage(KEYS.USERS, DEFAULT_USERS);
    if (localStorage.getItem(KEYS.REVIEWS) === null) writeStorage(KEYS.REVIEWS, DEFAULT_REVIEWS);
    if (localStorage.getItem(KEYS.CART) === null) writeStorage(KEYS.CART, []);
    if (localStorage.getItem(KEYS.FAVOURITES) === null) writeStorage(KEYS.FAVOURITES, ['item-1', 'item-6', 'item-15']);
    if (localStorage.getItem(KEYS.RECENT) === null) writeStorage(KEYS.RECENT, []);
  }

  ensureSeeded();

  global.FoodHubData = {
    KEYS,
    DEFAULT_ADDONS,
    readStorage,
    writeStorage,
    demoHash,
    getCategories: () => readStorage(KEYS.CATEGORIES, DEFAULT_CATEGORIES),
    saveCategories: (list) => writeStorage(KEYS.CATEGORIES, list),
    getMenu: () => readStorage(KEYS.MENU, DEFAULT_MENU),
    saveMenu: (list) => writeStorage(KEYS.MENU, list),
    getCart: () => readStorage(KEYS.CART, []),
    saveCart: (cart) => writeStorage(KEYS.CART, cart),
    getOrders: () => readStorage(KEYS.ORDERS, DEFAULT_ORDERS),
    saveOrders: (orders) => writeStorage(KEYS.ORDERS, orders),
    getUsers: () => readStorage(KEYS.USERS, DEFAULT_USERS),
    saveUsers: (users) => writeStorage(KEYS.USERS, users),
    getCurrentUser: () => readStorage(KEYS.CURRENT_USER, null),
    setCurrentUser: (user) => writeStorage(KEYS.CURRENT_USER, user),
    getCoupons: () => readStorage(KEYS.COUPONS, DEFAULT_COUPONS),
    saveCoupons: (coupons) => writeStorage(KEYS.COUPONS, coupons),
    getAppliedCoupon: () => readStorage(KEYS.APPLIED_COUPON, null),
    setAppliedCoupon: (code) => writeStorage(KEYS.APPLIED_COUPON, code),
    getFavourites: () => readStorage(KEYS.FAVOURITES, []),
    saveFavourites: (favs) => writeStorage(KEYS.FAVOURITES, favs),
    getRecent: () => readStorage(KEYS.RECENT, []),
    saveRecent: (ids) => writeStorage(KEYS.RECENT, ids),
    getReviews: () => readStorage(KEYS.REVIEWS, DEFAULT_REVIEWS),
    saveReviews: (rev) => writeStorage(KEYS.REVIEWS, rev),
    getSettings: () => readStorage(KEYS.SETTINGS, DEFAULT_SETTINGS),
    saveSettings: (s) => writeStorage(KEYS.SETTINGS, s),
    getContactMessages: () => readStorage(KEYS.CONTACT_MSGS, []),
    saveContactMessages: (msgs) => writeStorage(KEYS.CONTACT_MSGS, msgs)
  };
})(window);
