import "dart:convert";
import "dart:io";

import "package:http/http.dart" as http;
import "package:shared_preferences/shared_preferences.dart";

import "config.dart";

class ApiException implements Exception {
  ApiException(this.message, {this.status = 0});
  final String message;
  final int status;
  @override
  String toString() => message;
}

class Api {
  Api(this.baseUrl);
  final String baseUrl;
  String? cookie;

  static Future<Api> open() async {
    final api = Api(AppConfig.apiBaseUrl.replaceAll(RegExp(r"/+$"), ""));
    final prefs = await SharedPreferences.getInstance();
    api.cookie = prefs.getString("chl_cookie");
    return api;
  }

  Future<void> _saveCookie(http.Response response) async {
    final raw = response.headers["set-cookie"];
    if (raw == null || raw.isEmpty) return;
    cookie = raw.split(";").first;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString("chl_cookie", cookie!);
  }

  Future<void> clearSession() async {
    cookie = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove("chl_cookie");
  }

  Map<String, String> get _headers => {
        "Content-Type": "application/json",
        "Accept": "application/json",
        if (cookie != null) "Cookie": cookie!,
      };

  Future<Map<String, dynamic>> getJson(String path) async {
    return _decode(await _send(() => http.get(Uri.parse("$baseUrl$path"), headers: _headers)));
  }

  Future<Map<String, dynamic>> postJson(String path, Map<String, dynamic> body) async {
    return _decode(await _send(() => http.post(Uri.parse("$baseUrl$path"), headers: _headers, body: jsonEncode(body))));
  }

  Future<Map<String, dynamic>> patchJson(String path, Map<String, dynamic> body) async {
    return _decode(await _send(() => http.patch(Uri.parse("$baseUrl$path"), headers: _headers, body: jsonEncode(body))));
  }

  Future<http.Response> _send(Future<http.Response> Function() call) async {
    try {
      final response = await call().timeout(const Duration(seconds: 25));
      await _saveCookie(response);
      return response;
    } on SocketException {
      throw ApiException("Cannot reach $baseUrl. Start the Next.js server and check API_BASE_URL.");
    } on HttpException catch (error) {
      throw ApiException(error.message);
    }
  }

  Map<String, dynamic> _decode(http.Response response) {
    Map<String, dynamic> body = {};
    if (response.body.isNotEmpty) {
      final decoded = jsonDecode(response.body);
      if (decoded is Map<String, dynamic>) body = decoded;
    }
    if (response.statusCode >= 400) {
      throw ApiException(body["error"]?.toString() ?? "Request failed (${response.statusCode})", status: response.statusCode);
    }
    return body;
  }
}
