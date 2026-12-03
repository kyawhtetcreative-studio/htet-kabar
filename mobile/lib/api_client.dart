import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

String _normalizeBaseUrl(String value) =>
    value.endsWith('/') ? value : '$value/';

String _normalizeApiPath(String value) =>
    value.startsWith('/') ? value.substring(1) : value;

class ApiClient {
  ApiClient({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage(),
        _dio = Dio(BaseOptions(
          baseUrl: _normalizeBaseUrl(const String.fromEnvironment(
            'API_BASE_URL',
            defaultValue: 'https://htet-kabar.onrender.com/api/v1',
          )),
          connectTimeout: const Duration(seconds: 20),
          receiveTimeout: const Duration(seconds: 25),
          headers: const {'Accept': 'application/json'},
        ));

  final Dio _dio;
  final FlutterSecureStorage _storage;
  Future<void>? _refreshing;

  Future<Response<dynamic>> get(String path, {Map<String, dynamic>? query}) {
    return _request('GET', path, queryParameters: query);
  }

  Future<Response<dynamic>> post(String path, {Object? data}) {
    return _request('POST', path, data: data);
  }

  Future<Response<dynamic>> _request(
    String method,
    String path, {
    Object? data,
    Map<String, dynamic>? queryParameters,
    bool retry = true,
  }) async {
    final token = await _storage.read(key: 'hk_access_token');
    final headers = <String, dynamic>{};
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    try {
      return await _dio.request<dynamic>(
        _normalizeApiPath(path),
        data: data,
        queryParameters: queryParameters,
        options: Options(method: method, headers: headers),
      );
    } on DioException catch (error) {
      final isAuthRoute = path.startsWith('/auth/');
      if (retry &&
          error.response?.statusCode == 401 &&
          !isAuthRoute &&
          await _tryRefresh()) {
        return _request(
          method,
          path,
          data: data,
          queryParameters: queryParameters,
          retry: false,
        );
      }
      rethrow;
    }
  }

  Future<bool> _tryRefresh() async {
    final current = _refreshing;
    if (current != null) {
      try {
        await current;
        return true;
      } catch (_) {
        return false;
      }
    }

    final pending = _performRefresh();
    _refreshing = pending;
    try {
      await pending;
      return true;
    } catch (_) {
      await clearSession();
      return false;
    } finally {
      _refreshing = null;
    }
  }

  Future<void> _performRefresh() async {
    final refreshToken = await _storage.read(key: 'hk_refresh_token');
    if (refreshToken == null || refreshToken.isEmpty) {
      throw StateError('No refresh token is stored.');
    }

    final response = await _dio.post(
      'auth/refresh',
      data: {'refreshToken': refreshToken},
    );
    await storeSession(Map<String, dynamic>.from(response.data as Map));
  }

  Future<void> storeSession(Map<String, dynamic> response) async {
    final accessToken = response['accessToken'] as String?;
    final refreshToken = response['refreshToken'] as String?;
    if (accessToken == null || refreshToken == null) {
      throw const FormatException('The server returned an incomplete session.');
    }
    await _storage.write(key: 'hk_access_token', value: accessToken);
    await _storage.write(key: 'hk_refresh_token', value: refreshToken);
  }

  Future<String?> readRefreshToken() {
    return _storage.read(key: 'hk_refresh_token');
  }

  Future<void> clearSession() async {
    await _storage.delete(key: 'hk_access_token');
    await _storage.delete(key: 'hk_refresh_token');
  }
}
