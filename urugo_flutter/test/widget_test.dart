import "package:flutter_test/flutter_test.dart";
import "package:urugo_flutter/i18n.dart";

void main() {
  test("switches customer copy between English and Malayalam", () {
    expect(L10n("en").signIn, "Sign in");
    expect(L10n("ml").home, "ഹോം");
  });
}
