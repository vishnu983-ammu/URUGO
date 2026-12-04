class L10n {
  L10n(this.lang);
  final String lang;
  bool get ml => lang == "ml";

  String get appName => "URUGO";
  String get signIn => ml ? "സൈൻ ഇൻ" : "Sign in";
  String get customer => ml ? "ഉപഭോക്താവ്" : "Customer";
  String get partner => ml ? "പങ്കാളി" : "Partner";
  String get emailOrPhone => ml ? "ഇമെയിൽ അല്ലെങ്കിൽ മൊബൈൽ" : "Email or mobile";
  String get password => ml ? "പാസ്‌വേഡ്" : "Password";
  String get home => ml ? "ഹോം" : "Home";
  String get cart => ml ? "കാർട്ട്" : "Cart";
  String get loyalty => ml ? "ലോയൽറ്റി" : "Loyalty";
  String get shop => ml ? "കട" : "Shop";
  String get language => ml ? "ഭാഷ" : "Language";
  String get signOut => ml ? "സൈൻ ഔട്ട്" : "Sign out";
  String get nearby => ml ? "അടുത്ത ബിസിനസുകൾ" : "Nearby businesses";
  String get offers => ml ? "ഓഫറുകൾ" : "Offers";
  String get whatsapp => "WhatsApp";
  String get rate => ml ? "റേറ്റ് ചെയ്യുക" : "Rate this shop";
  String get add => ml ? "ചേർക്കുക" : "Add";
  String get checkout => ml ? "ഓർഡർ" : "Place order";
  String get retry => ml ? "വീണ്ടും ശ്രമിക്കുക" : "Retry";
  String get couldNotLoad => ml ? "ലോഡ് ചെയ്യാനായില്ല" : "This screen could not be loaded.";
  String get points => ml ? "പോയിന്റുകൾ" : "points";
  String get receipt => ml ? "രസീത്" : "Payment receipt";
  String get save => ml ? "സേവ്" : "Save";
}
