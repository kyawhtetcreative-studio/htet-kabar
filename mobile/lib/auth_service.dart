import 'package:google_sign_in/google_sign_in.dart';

import 'api_client.dart';

class AuthService {
  AuthService(this.api);

  final ApiClient api;
  bool _googleReady = false;

  Future<void> initialize() async {
    try {
      final response = await api.get('/mobile-config');
      final config = Map<String, dynamic>.from(response.data as Map);
      final serverClientId = config['googleServerClientId'] as String?;
      if (serverClientId == null || serverClientId.isEmpty) return;

      await GoogleSignIn.instance.initialize(
        serverClientId: serverClientId,
      );
      _googleReady = true;
    } catch (_) {
      // The app remains usable for public catalog browsing if config is offline.
      _googleReady = false;
    }
  }

  Future<Map<String, dynamic>> signInWithGoogle() async {
    if (!_googleReady) {
      await initialize();
    }
    if (!_googleReady) {
      throw StateError(
        'Google Login ကို Server မှာ မသတ်မှတ်ရသေးပါ။',
      );
    }

    final account = await GoogleSignIn.instance.authenticate();
    final idToken = account.authentication.idToken;
    if (idToken == null || idToken.isEmpty) {
      throw StateError('Google ID Token မရရှိပါ။');
    }

    final response = await api.post(
      '/auth/google',
      data: {'idToken': idToken},
    );
    final result = Map<String, dynamic>.from(response.data as Map);
    await api.storeSession(result);
    return Map<String, dynamic>.from(result['customer'] as Map);
  }

  Future<Map<String, dynamic>?> currentCustomer() async {
    try {
      final response = await api.get('/customer/me');
      return Map<String, dynamic>.from(response.data as Map);
    } catch (_) {
      return null;
    }
  }

  Future<void> signOut() async {
    final refreshToken = await api.readRefreshToken();
    if (refreshToken != null && refreshToken.isNotEmpty) {
      try {
        await api.post(
          '/auth/logout',
          data: {'refreshToken': refreshToken},
        );
      } catch (_) {
        // Clear local credentials even if the network is unavailable.
      }
    }
    await api.clearSession();
    try {
      await GoogleSignIn.instance.signOut();
    } catch (_) {
      // Backend refresh-token revocation is the important logout action.
    }
  }
}
