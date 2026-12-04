import "dart:convert";

// The Flutter SDK still exports Material from this library. The newer
// package:material_ui replacement is not shipped with this SDK yet.
// ignore: deprecated_member_use
import "package:flutter/material.dart";
import "package:geolocator/geolocator.dart";
import "package:image_picker/image_picker.dart";
import "package:shared_preferences/shared_preferences.dart";
import "package:url_launcher/url_launcher.dart";

import "api.dart";
import "i18n.dart";
import "models.dart";

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  ErrorWidget.builder = (details) => Material(
        color: const Color(0xFFE7EEF8),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text("URUGO\n\n${details.exceptionAsString()}", style: const TextStyle(fontSize: 16)),
          ),
        ),
      );
  final prefs = await SharedPreferences.getInstance();
  runApp(UrugoApp(lang: prefs.getString("lang") ?? "en"));
}

class UrugoApp extends StatefulWidget {
  const UrugoApp({super.key, required this.lang});
  final String lang;
  @override
  State<UrugoApp> createState() => _UrugoAppState();
}

class _UrugoAppState extends State<UrugoApp> {
  late String lang = widget.lang;
  Api? api;
  String? role;
  Map<String, dynamic>? user;
  final cart = <String, CartLine>{};
  String? bootError;

  @override
  void initState() {
    super.initState();
    _boot();
  }

  Future<void> _boot() async {
    try {
      final client = await Api.open();
      Map<String, dynamic> me = {};
      try {
        me = await client.getJson("/api/auth/me");
      } on ApiException {
        me = {};
      }
      if (!mounted) return;
      setState(() {
        api = client;
        role = me["role"]?.toString();
        user = me["user"] is Map ? Map<String, dynamic>.from(me["user"] as Map) : null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => bootError = "$error");
    }
  }

  Future<void> setLang(String next) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString("lang", next);
    setState(() => lang = next);
  }

  Future<void> signOut() async {
    try {
      await api?.postJson("/api/auth/logout", {});
    } catch (_) {}
    await api?.clearSession();
    setState(() {
      role = null;
      user = null;
      cart.clear();
    });
  }

  @override
  Widget build(BuildContext context) {
    final text = L10n(lang);
    return MaterialApp(
      title: "URUGO",
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF0B2F66)),
        scaffoldBackgroundColor: const Color(0xFFE7EEF8),
        useMaterial3: true,
      ),
      builder: (context, child) => SafeArea(child: child ?? const SizedBox.shrink()),
      home: bootError != null
          ? _MessageScreen(title: text.appName, message: bootError!, onRetry: () {
              setState(() => bootError = null);
              _boot();
            })
          : api == null
              ? const Scaffold(body: Center(child: CircularProgressIndicator()))
              : role == null
                  ? LoginScreen(
                      api: api!,
                      text: text,
                      lang: lang,
                      onLang: setLang,
                      onSignedIn: (nextRole, nextUser) => setState(() {
                        role = nextRole;
                        user = nextUser;
                      }),
                    )
                  : role == "partner"
                      ? PartnerHome(api: api!, text: text, user: user ?? {}, onLang: setLang, onSignOut: signOut)
                      : CustomerShell(api: api!, text: text, user: user ?? {}, cart: cart, onLang: setLang, onSignOut: signOut, onChanged: () => setState(() {})),
    );
  }
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.api, required this.text, required this.lang, required this.onLang, required this.onSignedIn});
  final Api api;
  final L10n text;
  final String lang;
  final ValueChanged<String> onLang;
  final void Function(String role, Map<String, dynamic> user) onSignedIn;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final id = TextEditingController();
  final password = TextEditingController();
  bool partner = false;
  bool busy = false;
  String error = "";

  Future<void> submit() async {
    setState(() {
      busy = true;
      error = "";
    });
    try {
      if (partner) {
        await widget.api.postJson("/api/partner/login", {"email": id.text.trim(), "password": password.text});
      } else {
        await widget.api.postJson("/api/auth/login", {"identifier": id.text.trim(), "password": password.text});
      }
      final me = await widget.api.getJson("/api/auth/me");
      final role = "${me["role"] ?? ""}";
      final user = me["user"] is Map ? Map<String, dynamic>.from(me["user"] as Map) : <String, dynamic>{};
      if (role != "customer" && role != "partner") throw ApiException("This app is for customers and partners.");
      widget.onSignedIn(role, user);
    } on ApiException catch (error) {
      setState(() => this.error = error.message);
    } catch (error) {
      setState(() => this.error = "$error");
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = widget.text;
    return Scaffold(
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          Row(
            children: [
              Text(text.appName, style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w800, color: Color(0xFF0B2F66))),
              const Spacer(),
              TextButton(onPressed: () => widget.onLang(widget.lang == "en" ? "ml" : "en"), child: Text(widget.lang == "en" ? "മലയാളം" : "English")),
            ],
          ),
          const SizedBox(height: 8),
          Text(text.signIn, style: const TextStyle(fontSize: 18)),
          const SizedBox(height: 16),
          SegmentedButton<bool>(
            segments: [
              ButtonSegment(value: false, label: Text(text.customer)),
              ButtonSegment(value: true, label: Text(text.partner)),
            ],
            selected: {partner},
            onSelectionChanged: (value) => setState(() => partner = value.first),
          ),
          const SizedBox(height: 16),
          TextField(controller: id, decoration: InputDecoration(labelText: partner ? "Email" : text.emailOrPhone), keyboardType: TextInputType.emailAddress),
          const SizedBox(height: 12),
          TextField(controller: password, decoration: InputDecoration(labelText: text.password), obscureText: true),
          if (error.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(error, style: const TextStyle(color: Colors.red))),
          const SizedBox(height: 16),
          FilledButton(onPressed: busy ? null : submit, child: Text(busy ? "…" : text.signIn)),
        ],
      ),
    );
  }
}

class CustomerShell extends StatefulWidget {
  const CustomerShell({super.key, required this.api, required this.text, required this.user, required this.cart, required this.onLang, required this.onSignOut, required this.onChanged});
  final Api api;
  final L10n text;
  final Map<String, dynamic> user;
  final Map<String, CartLine> cart;
  final ValueChanged<String> onLang;
  final Future<void> Function() onSignOut;
  final VoidCallback onChanged;
  @override
  State<CustomerShell> createState() => _CustomerShellState();
}

class _CustomerShellState extends State<CustomerShell> {
  int tab = 0;
  @override
  Widget build(BuildContext context) {
    final pages = [
      HomeScreen(api: widget.api, text: widget.text, cart: widget.cart, onChanged: widget.onChanged),
      CartScreen(api: widget.api, text: widget.text, cart: widget.cart, onChanged: widget.onChanged),
      LoyaltyScreen(api: widget.api, text: widget.text),
    ];
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.text.appName),
        actions: [
          IconButton(onPressed: () => widget.onLang(widget.text.ml ? "en" : "ml"), icon: const Icon(Icons.language)),
          IconButton(onPressed: widget.onSignOut, icon: const Icon(Icons.logout)),
        ],
      ),
      body: pages[tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (value) => setState(() => tab = value),
        destinations: [
          NavigationDestination(icon: const Icon(Icons.storefront), label: widget.text.home),
          NavigationDestination(icon: Badge(isLabelVisible: widget.cart.isNotEmpty, label: Text("${widget.cart.length}"), child: const Icon(Icons.shopping_bag)), label: widget.text.cart),
          NavigationDestination(icon: const Icon(Icons.stars), label: widget.text.loyalty),
        ],
      ),
    );
  }
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.api, required this.text, required this.cart, required this.onChanged});
  final Api api;
  final L10n text;
  final Map<String, CartLine> cart;
  final VoidCallback onChanged;
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  String district = "Alappuzha";
  double? lat;
  double? lng;
  List<Shop> shops = [];
  String error = "";
  bool loading = true;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> locate() async {
    try {
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
        setState(() => error = "Location is off. Showing $district.");
        return;
      }
      final position = await Geolocator.getCurrentPosition();
      final resolved = await widget.api.getJson("/api/districts?lat=${position.latitude}&lng=${position.longitude}");
      final name = resolved["current"] is Map ? "${(resolved["current"] as Map)["name"] ?? district}" : district;
      setState(() {
        lat = position.latitude;
        lng = position.longitude;
        if (name.isNotEmpty && name != "Kerala") district = name;
      });
      await load();
    } catch (error) {
      setState(() => this.error = "$error");
    }
  }

  Future<void> load() async {
    setState(() => loading = true);
    try {
      final query = "district=${Uri.encodeQueryComponent(district)}&limit=30${lat == null ? "" : "&lat=$lat&lng=$lng"}";
      final data = await widget.api.getJson("/api/vendors?$query");
      final rows = ((data["vendors"] as List?) ?? []).whereType<Map>().map((item) => Shop.fromJson(Map<String, dynamic>.from(item))).toList();
      rows.sort((a, b) {
        final byRating = b.rating.compareTo(a.rating);
        if (byRating != 0) return byRating;
        return (a.distanceKm ?? 9999).compareTo(b.distanceKm ?? 9999);
      });
      if (!mounted) return;
      setState(() {
        shops = rows;
        error = "";
        loading = false;
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        this.error = error.message;
        loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        this.error = "$error";
        loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: Row(
            children: [
              Expanded(child: Text("${widget.text.nearby}\n$district", style: const TextStyle(fontWeight: FontWeight.w700))),
              TextButton(onPressed: locate, child: const Text("Near me")),
            ],
          ),
        ),
        if (error.isNotEmpty) Padding(padding: const EdgeInsets.all(16), child: Text(error)),
        Expanded(
          child: loading
              ? const Center(child: CircularProgressIndicator())
                  : shops.isEmpty
                  ? const Center(child: Text("No shops in this district yet."))
                  : ListView.builder(
                      padding: const EdgeInsets.all(16),
                      itemCount: shops.length,
                      itemBuilder: (context, index) {
                        final shop = shops[index];
                        return Card(
                          child: ListTile(
                            title: Text(shop.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                            subtitle: Text("${shop.category} · ${shop.rating.toStringAsFixed(1)} ★ · ${shop.distanceKm == null ? shop.area : "${shop.distanceKm!.toStringAsFixed(1)} km"}"),
                            trailing: const Icon(Icons.chevron_right),
                            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ShopScreen(api: widget.api, text: widget.text, shopId: shop.id, cart: widget.cart, onChanged: widget.onChanged))),
                          ),
                        );
                      },
                    ),
        ),
      ],
    );
  }
}

class ShopScreen extends StatefulWidget {
  const ShopScreen({super.key, required this.api, required this.text, required this.shopId, required this.cart, required this.onChanged});
  final Api api;
  final L10n text;
  final String shopId;
  final Map<String, CartLine> cart;
  final VoidCallback onChanged;
  @override
  State<ShopScreen> createState() => _ShopScreenState();
}

class _ShopScreenState extends State<ShopScreen> {
  Shop? shop;
  String error = "";
  final comment = TextEditingController();
  int stars = 5;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final data = await widget.api.getJson("/api/vendors/${widget.shopId}");
      setState(() => shop = Shop.fromJson(Map<String, dynamic>.from(data["vendor"] as Map)));
    } on ApiException catch (error) {
      setState(() => this.error = error.message);
    }
  }

  Future<void> rate() async {
    try {
      await widget.api.postJson("/api/vendors/${widget.shopId}/reviews", {"stars": stars, "comment": comment.text.trim()});
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text("Rating saved")));
      await load();
    } on ApiException catch (error) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.message)));
    }
  }

  Future<void> whatsapp() async {
    final digits = (shop?.whatsapp ?? "").replaceAll(RegExp(r"\D"), "");
    if (digits.length < 10) return;
    final uri = Uri.parse("https://wa.me/$digits");
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final shop = this.shop;
    if (error.isNotEmpty && shop == null) return _MessageScreen(title: widget.text.shop, message: error, onRetry: load);
    if (shop == null) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    return Scaffold(
      appBar: AppBar(title: Text(shop.name)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text("${shop.rating.toStringAsFixed(1)} ★  ${shop.ratingCount}", style: const TextStyle(fontWeight: FontWeight.w700)),
          Text(shop.address),
          if (shop.offers.isNotEmpty) ...[
            const SizedBox(height: 12),
            Text(widget.text.offers, style: const TextStyle(fontWeight: FontWeight.w800)),
            for (final offer in shop.offers) ListTile(title: Text(offer.title), subtitle: Text(offer.detail)),
          ],
          const SizedBox(height: 8),
          for (final product in shop.products)
            ListTile(
              title: Text(product.name),
              subtitle: Text("₹${product.price.toStringAsFixed(0)} ${product.unit}"),
              trailing: FilledButton(
                onPressed: () {
                  final line = widget.cart[product.id];
                  if (line == null) {
                    widget.cart[product.id] = CartLine(shopId: shop.id, product: product, qty: 1, distanceKm: shop.distanceKm);
                  } else {
                    line.qty += 1;
                  }
                  widget.onChanged();
                },
                child: Text(widget.text.add),
              ),
            ),
          OutlinedButton(onPressed: whatsapp, child: Text(widget.text.whatsapp)),
          const Divider(),
          Text(widget.text.rate, style: const TextStyle(fontWeight: FontWeight.w800)),
          DropdownButton<int>(
            value: stars,
            items: [1, 2, 3, 4, 5].map((value) => DropdownMenuItem(value: value, child: Text("$value ★"))).toList(),
            onChanged: (value) => setState(() => stars = value ?? 5),
          ),
          TextField(controller: comment, decoration: const InputDecoration(labelText: "Review")),
          FilledButton(onPressed: rate, child: Text(widget.text.save)),
        ],
      ),
    );
  }
}

class CartScreen extends StatefulWidget {
  const CartScreen({super.key, required this.api, required this.text, required this.cart, required this.onChanged});
  final Api api;
  final L10n text;
  final Map<String, CartLine> cart;
  final VoidCallback onChanged;
  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  final address = TextEditingController();
  String fulfillment = "delivery";
  String message = "";
  bool busy = false;

  Future<void> order() async {
    final lines = widget.cart.values.toList();
    if (lines.isEmpty) return;
    final shopId = lines.first.shopId;
    if (lines.any((line) => line.shopId != shopId)) {
      setState(() => message = "Order one shop at a time.");
      return;
    }
    setState(() => busy = true);
    try {
      await widget.api.postJson("/api/orders", {
        "vendorId": shopId,
        "fulfillment": fulfillment,
        "distanceKm": lines.first.distanceKm ?? 1,
        "pickupTime": "18:00",
        "address": address.text.trim(),
        "items": lines.map((line) => {"productId": line.product.id, "qty": line.qty}).toList(),
      });
      widget.cart.clear();
      widget.onChanged();
      setState(() => message = "Order placed");
    } on ApiException catch (error) {
      setState(() => message = error.message);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final lines = widget.cart.values.toList();
    if (lines.isEmpty) return Center(child: Text(widget.text.cart));
    final total = lines.fold<double>(0, (sum, line) => sum + line.total);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        for (final line in lines)
          ListTile(
            title: Text(line.product.name),
            subtitle: Text("x${line.qty} · ₹${line.total.toStringAsFixed(0)}"),
            trailing: IconButton(
              icon: const Icon(Icons.remove_circle_outline),
              onPressed: () {
                line.qty -= 1;
                if (line.qty <= 0) widget.cart.remove(line.product.id);
                widget.onChanged();
                setState(() {});
              },
            ),
          ),
        Text("₹${total.toStringAsFixed(0)}", style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        DropdownButton<String>(
          value: fulfillment,
          items: const [
            DropdownMenuItem(value: "delivery", child: Text("Home delivery")),
            DropdownMenuItem(value: "pickup", child: Text("Shop pickup")),
          ],
          onChanged: (value) => setState(() => fulfillment = value ?? "delivery"),
        ),
        TextField(controller: address, decoration: const InputDecoration(labelText: "Delivery address")),
        if (message.isNotEmpty) Text(message),
        FilledButton(onPressed: busy ? null : order, child: Text(widget.text.checkout)),
      ],
    );
  }
}

class LoyaltyScreen extends StatefulWidget {
  const LoyaltyScreen({super.key, required this.api, required this.text});
  final Api api;
  final L10n text;
  @override
  State<LoyaltyScreen> createState() => _LoyaltyScreenState();
}

class _LoyaltyScreenState extends State<LoyaltyScreen> {
  String error = "";
  Map<String, dynamic>? data;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final next = await widget.api.getJson("/api/loyalty");
      setState(() {
        data = next;
        error = "";
      });
    } on ApiException catch (error) {
      setState(() => this.error = error.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (error.isNotEmpty) return _MessageScreen(title: widget.text.loyalty, message: error, onRetry: load);
    if (data == null) return const Center(child: CircularProgressIndicator());
    final history = ((data!["history"] as List?) ?? []).whereType<Map>().toList();
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text("${data!["points"] ?? 0} ${widget.text.points}", style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
        for (final row in history) ListTile(title: Text("${row["note"] ?? ""}"), subtitle: Text("${row["points"] ?? ""}")),
      ],
    );
  }
}

class PartnerHome extends StatefulWidget {
  const PartnerHome({super.key, required this.api, required this.text, required this.user, required this.onLang, required this.onSignOut});
  final Api api;
  final L10n text;
  final Map<String, dynamic> user;
  final ValueChanged<String> onLang;
  final Future<void> Function() onSignOut;
  @override
  State<PartnerHome> createState() => _PartnerHomeState();
}

class _PartnerHomeState extends State<PartnerHome> {
  final name = TextEditingController();
  final address = TextEditingController();
  final whatsapp = TextEditingController();
  final lat = TextEditingController();
  final lng = TextEditingController();
  final offerTitle = TextEditingController();
  final offerDetail = TextEditingController();
  final productName = TextEditingController();
  final productPrice = TextEditingController();
  final productUnit = TextEditingController(text: "1 kg");
  final transaction = TextEditingController();
  String feature = "verified_badge";
  String message = "";
  String? receipt;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final data = await widget.api.getJson("/api/partner/shop");
      final shop = Map<String, dynamic>.from(data["shop"] as Map);
      name.text = "${shop["name"] ?? ""}";
      address.text = "${shop["address"] ?? ""}";
      whatsapp.text = "${shop["whatsapp"] ?? ""}";
      lat.text = "${shop["lat"] ?? ""}";
      lng.text = "${shop["lng"] ?? ""}";
      setState(() => message = "");
    } on ApiException catch (error) {
      setState(() => message = error.message);
    }
  }

  Future<void> saveShop() async {
    try {
      final nextLat = double.tryParse(lat.text.trim());
      final nextLng = double.tryParse(lng.text.trim());
      await widget.api.patchJson("/api/partner/shop", {
        "name": name.text.trim(),
        "address": address.text.trim(),
        "whatsapp": whatsapp.text.trim(),
        if (nextLat != null && nextLng != null) "lat": nextLat,
        if (nextLat != null && nextLng != null) "lng": nextLng,
      });
      setState(() => message = "Shop saved");
    } on ApiException catch (error) {
      setState(() => message = error.message);
    }
  }

  Future<void> addOffer() async {
    try {
      await widget.api.postJson("/api/partner/offers", {"title": offerTitle.text.trim(), "detail": offerDetail.text.trim(), "active": true});
      setState(() => message = "Offer added");
    } on ApiException catch (error) {
      setState(() => message = error.message);
    }
  }

  Future<void> addProduct() async {
    try {
      final unit = productUnit.text.trim();
      await widget.api.postJson("/api/partner/products", {
        "name": productName.text.trim(),
        "price": num.tryParse(productPrice.text) ?? 0,
        "unit": unit,
        "unitMode": unit.toLowerCase().contains("kg") ? "kg" : "pack",
      });
      setState(() => message = "Product added");
    } on ApiException catch (error) {
      setState(() => message = error.message);
    }
  }

  Future<void> pickReceipt() async {
    final file = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 60, maxWidth: 1200);
    if (file == null) return;
    final bytes = await file.readAsBytes();
    receipt = "data:image/jpeg;base64,${base64Encode(bytes)}";
    setState(() => message = "Receipt ready");
  }

  Future<void> submitPayment() async {
    try {
      await widget.api.postJson("/api/payment-upgrades", {
        "feature_key": feature,
        "transaction_id": transaction.text.trim(),
        "receipt_url": receipt ?? "",
      });
      setState(() => message = "Receipt sent for admin verification");
    } on ApiException catch (error) {
      setState(() => message = error.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.user["shop"]?.toString().isNotEmpty == true ? "${widget.user["shop"]}" : widget.text.partner),
        actions: [
          IconButton(onPressed: () => widget.onLang(widget.text.ml ? "en" : "ml"), icon: const Icon(Icons.language)),
          IconButton(onPressed: widget.onSignOut, icon: const Icon(Icons.logout)),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(controller: name, decoration: const InputDecoration(labelText: "Shop name")),
          TextField(controller: address, decoration: const InputDecoration(labelText: "Address")),
          TextField(controller: whatsapp, decoration: const InputDecoration(labelText: "WhatsApp")),
          TextField(controller: lat, decoration: const InputDecoration(labelText: "Latitude"), keyboardType: TextInputType.number),
          TextField(controller: lng, decoration: const InputDecoration(labelText: "Longitude"), keyboardType: TextInputType.number),
          FilledButton(onPressed: saveShop, child: Text(widget.text.save)),
          const Divider(),
          TextField(controller: offerTitle, decoration: const InputDecoration(labelText: "Offer title")),
          TextField(controller: offerDetail, decoration: const InputDecoration(labelText: "Offer details")),
          OutlinedButton(onPressed: addOffer, child: const Text("Add offer")),
          TextField(controller: productName, decoration: const InputDecoration(labelText: "Product")),
          TextField(controller: productPrice, decoration: const InputDecoration(labelText: "Price"), keyboardType: TextInputType.number),
          TextField(controller: productUnit, decoration: const InputDecoration(labelText: "Unit")),
          OutlinedButton(onPressed: addProduct, child: const Text("Add product")),
          const Divider(),
          Text(widget.text.receipt, style: const TextStyle(fontWeight: FontWeight.w800)),
          DropdownButton<String>(
            value: feature,
            items: const [
              DropdownMenuItem(value: "verified_badge", child: Text("Verified badge")),
              DropdownMenuItem(value: "products", child: Text("Products")),
              DropdownMenuItem(value: "photos", child: Text("Photos")),
              DropdownMenuItem(value: "offers", child: Text("Offers")),
              DropdownMenuItem(value: "order_channels", child: Text("Orders")),
            ],
            onChanged: (value) => setState(() => feature = value ?? "verified_badge"),
          ),
          TextField(controller: transaction, decoration: const InputDecoration(labelText: "Transaction ID")),
          OutlinedButton(onPressed: pickReceipt, child: const Text("Upload QR receipt")),
          FilledButton(onPressed: submitPayment, child: const Text("Send for verification")),
          if (message.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(message)),
        ],
      ),
    );
  }
}

class _MessageScreen extends StatelessWidget {
  const _MessageScreen({required this.title, required this.message, required this.onRetry});
  final String title;
  final String message;
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(title, style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              Text(message, textAlign: TextAlign.center),
              const SizedBox(height: 12),
              FilledButton(onPressed: onRetry, child: const Text("Retry")),
            ],
          ),
        ),
      ),
    );
  }
}
