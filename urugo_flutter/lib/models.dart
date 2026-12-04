class Shop {
  Shop.fromJson(Map<String, dynamic> json)
      : id = "${json["id"] ?? ""}",
        name = "${json["name"] ?? ""}",
        category = "${json["categoryName"] ?? json["category"] ?? ""}",
        area = "${json["area"] ?? ""}",
        district = "${json["district"] ?? ""}",
        address = "${json["address"] ?? ""}",
        phone = "${json["phone"] ?? ""}",
        whatsapp = "${json["whatsapp"] ?? ""}",
        description = "${json["description"] ?? ""}",
        rating = (json["ratingAvg"] as num?)?.toDouble() ?? 0,
        ratingCount = (json["ratingCount"] as num?)?.toInt() ?? 0,
        distanceKm = (json["distanceKm"] as num?)?.toDouble(),
        lat = (json["lat"] as num?)?.toDouble() ?? 0,
        lng = (json["lng"] as num?)?.toDouble() ?? 0,
        offers = ((json["offers"] as List?) ?? []).whereType<Map>().map((item) => Offer.fromJson(Map<String, dynamic>.from(item))).toList(),
        products = ((json["products"] as List?) ?? []).whereType<Map>().map((item) => Product.fromJson(Map<String, dynamic>.from(item))).where((item) => item.active).toList();

  final String id;
  final String name;
  final String category;
  final String area;
  final String district;
  final String address;
  final String phone;
  final String whatsapp;
  final String description;
  final double rating;
  final int ratingCount;
  final double? distanceKm;
  final double lat;
  final double lng;
  final List<Offer> offers;
  final List<Product> products;
}

class Offer {
  Offer.fromJson(Map<String, dynamic> json)
      : title = "${json["title"] ?? ""}",
        detail = "${json["detail"] ?? ""}";
  final String title;
  final String detail;
}

class Product {
  Product.fromJson(Map<String, dynamic> json)
      : id = "${json["id"] ?? ""}",
        name = "${json["name"] ?? ""}",
        price = (json["offerPrice"] as num?)?.toDouble() ?? (json["price"] as num?)?.toDouble() ?? 0,
        unit = "${json["unit"] ?? ""}",
        active = json["active"] != false;
  final String id;
  final String name;
  final double price;
  final String unit;
  final bool active;
}

class CartLine {
  CartLine({required this.shopId, required this.product, required this.qty, this.distanceKm});
  final String shopId;
  final Product product;
  final double? distanceKm;
  int qty;
  double get total => product.price * qty;
}
