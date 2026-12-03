// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';

import 'api_client.dart';
import 'auth_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final api = ApiClient();
  final auth = AuthService(api);
  await auth.initialize();
  runApp(HtetKabarApp(api: api, auth: auth));
}

class HtetKabarApp extends StatelessWidget {
  const HtetKabarApp({super.key, required this.api, required this.auth});

  final ApiClient api;
  final AuthService auth;

  @override
  Widget build(BuildContext context) {
    const navy = Color(0xFF111827);
    const gold = Color(0xFFD5AD58);
    return MaterialApp(
      title: 'HTET KABAR',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: gold,
          brightness: Brightness.light,
          primary: navy,
          secondary: gold,
        ),
        scaffoldBackgroundColor: const Color(0xFFF5F6F8),
        appBarTheme: const AppBarTheme(
          backgroundColor: navy,
          foregroundColor: Colors.white,
          centerTitle: false,
        ),
        cardTheme: CardThemeData(
          color: Colors.white,
          elevation: 1,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
          ),
        ),
        inputDecorationTheme: InputDecorationTheme(
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      ),
      home: HomePage(api: api, auth: auth),
    );
  }
}

class HomePage extends StatefulWidget {
  const HomePage({super.key, required this.api, required this.auth});

  final ApiClient api;
  final AuthService auth;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  List<Map<String, dynamic>> _services = [];
  Map<String, dynamic>? _customer;
  Map<String, dynamic> _settings = {};
  bool _loading = true;
  bool _busy = false;
  bool _english = false;

  String tr(String mm, String en) => _english ? en : mm;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        widget.api.get('/services'),
        widget.api.get('/site-settings'),
      ]);
      final rawServices = results[0].data as List<dynamic>;
      final rawSettings = results[1].data as Map;
      final customer = await widget.auth.currentCustomer();
      if (!mounted) return;
      setState(() {
        _services = rawServices
            .map((item) => Map<String, dynamic>.from(item as Map))
            .toList();
        _settings = Map<String, dynamic>.from(rawSettings);
        _customer = customer;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _loading = false);
      _message(tr('အချက်အလက် ရယူ၍မရပါ။ Internet ချိတ်ဆက်မှုကို စစ်ဆေးပါ။',
          'Could not load data. Check your internet connection.'));
    }
  }

  void _message(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _signIn() async {
    setState(() => _busy = true);
    try {
      final customer = await widget.auth.signInWithGoogle();
      if (!mounted) return;
      setState(() => _customer = customer);
      _message(tr('Google Account ဖြင့် Login ဝင်ပြီးပါပြီ။',
          'Signed in with Google.'));
    } catch (error) {
      _message(error.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _signOut() async {
    await widget.auth.signOut();
    if (!mounted) return;
    setState(() => _customer = null);
    _message(tr('Logout ပြုလုပ်ပြီးပါပြီ။', 'You have signed out.'));
  }

  String _money(dynamic value) {
    final number = num.tryParse(value.toString()) ?? 0;
    return '${number.toStringAsFixed(0)} MMK';
  }

  Future<void> _placeOrder(
    Map<String, dynamic> service,
    Map<String, dynamic> package,
  ) async {
    if (_customer == null) {
      _message(tr('Order တင်ရန် Google Login ဝင်ပါ။',
          'Sign in with Google before placing an order.'));
      await _signIn();
      if (!mounted || _customer == null) return;
    }

    final name = TextEditingController(
      text: (_customer?['name'] ?? '').toString(),
    );
    final phone = TextEditingController();
    final contact = TextEditingController();
    final brief = TextEditingController();
    final formKey = GlobalKey<FormState>();

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(tr('ဝန်ဆောင်မှု Order တင်ရန်', 'Place an order')),
        content: SizedBox(
          width: 420,
          child: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                      '${service['name']} • ${package['name']}',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text(_money(package['price']),
                        style: const TextStyle(color: Color(0xFF8A6828))),
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: name,
                    decoration: InputDecoration(
                      labelText: tr('အမည်', 'Your name'),
                    ),
                    validator: (v) =>
                        v == null || v.trim().isEmpty ? tr('အမည်ဖြည့်ပါ', 'Required') : null,
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: phone,
                    keyboardType: TextInputType.phone,
                    decoration: InputDecoration(
                      labelText: tr('ဖုန်းနံပါတ်', 'Phone number'),
                    ),
                    validator: (v) =>
                        v == null || v.trim().isEmpty ? tr('ဖုန်းနံပါတ်ဖြည့်ပါ', 'Required') : null,
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: contact,
                    decoration: InputDecoration(
                      labelText: tr('အခြားဆက်သွယ်ရန် (မဖြစ်မနေမဟုတ်)', 'Other contact (optional)'),
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: brief,
                    minLines: 3,
                    maxLines: 5,
                    decoration: InputDecoration(
                      labelText: tr('လိုအပ်ချက် အသေးစိတ်', 'Project details'),
                      alignLabelWithHint: true,
                    ),
                    validator: (v) =>
                        v == null || v.trim().isEmpty ? tr('လိုအပ်ချက်ရေးပါ', 'Required') : null,
                  ),
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(tr('မလုပ်တော့ပါ', 'Cancel')),
          ),
          FilledButton(
            onPressed: () {
              if (formKey.currentState?.validate() ?? false) {
                Navigator.pop(dialogContext, true);
              }
            },
            child: Text(tr('Order တင်မည်', 'Submit order')),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      setState(() => _busy = true);
      try {
        final response = await widget.api.post(
          '/orders',
          data: {
            'customerName': name.text.trim(),
            'phone': phone.text.trim(),
            'contact': contact.text.trim(),
            'serviceId': service['id'],
            'packageName': package['name'],
            'brief': brief.text.trim(),
          },
        );
        final order = Map<String, dynamic>.from(response.data as Map);
        _message(
          '${tr('Order တင်ပြီးပါပြီ။ Order Code', 'Order submitted. Order code')}: ${order['order_code']}',
        );
      } catch (error) {
        _message(error.toString());
      } finally {
        if (mounted) setState(() => _busy = false);
      }
    }

    name.dispose();
    phone.dispose();
    contact.dispose();
    brief.dispose();
  }

  Future<void> _showOrders() async {
    if (_customer == null) {
      _message(tr('Order ကြည့်ရန် Login ဝင်ပါ။', 'Sign in to view your orders.'));
      return;
    }
    try {
      final response = await widget.api.get('/orders');
      final data = Map<String, dynamic>.from(response.data as Map);
      final orders = (data['items'] as List<dynamic>)
          .map((item) => Map<String, dynamic>.from(item as Map))
          .toList();
      if (!mounted) return;
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (sheetContext) => SafeArea(
          child: SizedBox(
            height: MediaQuery.of(sheetContext).size.height * .72,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text(
                    tr('ကျွန်ုပ်၏ Order များ', 'My orders'),
                    style: Theme.of(sheetContext).textTheme.titleLarge,
                  ),
                ),
                Expanded(
                  child: orders.isEmpty
                      ? Center(child: Text(tr('Order မရှိသေးပါ။', 'No orders yet.')))
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: orders.length,
                          separatorBuilder: (_, _) => const SizedBox(height: 8),
                          itemBuilder: (context, index) {
                            final order = orders[index];
                            return Card(
                              child: ListTile(
                                title: Text('${order['order_code']}'),
                                subtitle: Text(
                                  '${order['service_name']} • ${order['package_name']}\n'
                                  '${_money(order['price'])} • ${order['payment_status']}',
                                ),
                                isThreeLine: true,
                                trailing: const Icon(Icons.chevron_right),
                                onTap: () {
                                  Navigator.pop(sheetContext);
                                  _submitPayment(order);
                                },
                              ),
                            );
                          },
                        ),
                ),
              ],
            ),
          ),
        ),
      );
    } catch (error) {
      _message(error.toString());
    }
  }

  Future<void> _submitPayment(Map<String, dynamic> order) async {
    final phone = TextEditingController();
    final method = TextEditingController(text: 'KBZPay');
    final reference = TextEditingController();
    final last6 = TextEditingController();
    final now = DateTime.now();
    final date = TextEditingController(
      text: '${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}',
    );
    final time = TextEditingController(
      text: '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}',
    );
    final formKey = GlobalKey<FormState>();

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(tr('Payment တင်ပြရန်', 'Submit payment')),
        content: SizedBox(
          width: 420,
          child: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('${order['order_code']} • ${_money(order['price'])}'),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: phone,
                    decoration: InputDecoration(labelText: tr('Order ဖုန်းနံပါတ်', 'Order phone')),
                    validator: (v) => v == null || v.trim().isEmpty ? tr('ဖုန်းဖြည့်ပါ', 'Required') : null,
                  ),
                  const SizedBox(height: 8),
                  TextFormField(
                    controller: method,
                    decoration: InputDecoration(labelText: tr('ငွေပေးချေမှုနည်းလမ်း', 'Payment method')),
                    validator: (v) => v == null || v.trim().isEmpty ? tr('ဖြည့်ပါ', 'Required') : null,
                  ),
                  const SizedBox(height: 8),
                  TextFormField(
                    controller: reference,
                    decoration: InputDecoration(labelText: tr('Transaction Reference', 'Transaction reference')),
                  ),
                  const SizedBox(height: 8),
                  TextFormField(
                    controller: last6,
                    keyboardType: TextInputType.number,
                    maxLength: 6,
                    decoration: InputDecoration(labelText: tr('နောက်ဆုံး ဂဏန်း ၆ လုံး', 'Last 6 digits')),
                    validator: (v) => v == null || !RegExp(r'^\d{6}$').hasMatch(v.trim()) ? tr('ဂဏန်း ၆ လုံးဖြည့်ပါ', 'Enter 6 digits') : null,
                  ),
                  const SizedBox(height: 8),
                  TextFormField(
                    controller: date,
                    decoration: InputDecoration(labelText: tr('ငွေလွှဲသည့်နေ့ (YYYY-MM-DD)', 'Payment date (YYYY-MM-DD)')),
                    validator: (v) => v == null || !RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(v.trim()) ? tr('ရက်စွဲပုံစံမမှန်ပါ', 'Invalid date format') : null,
                  ),
                  const SizedBox(height: 8),
                  TextFormField(
                    controller: time,
                    decoration: InputDecoration(labelText: tr('ငွေလွှဲသည့်အချိန် (HH:MM)', 'Payment time (HH:MM)')),
                    validator: (v) => v == null || !RegExp(r'^\d{2}:\d{2}$').hasMatch(v.trim()) ? tr('အချိန်ပုံစံမမှန်ပါ', 'Invalid time format') : null,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    tr('ငွေလွှဲအထောက်အထား ပုံတင်ခြင်းကို Private Storage ချိတ်ဆက်ပြီးမှ ဖွင့်ပေးပါမည်။',
                       'Receipt image upload will be enabled after private storage is configured.'),
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(tr('ပယ်ဖျက်', 'Cancel')),
          ),
          FilledButton(
            onPressed: () {
              if (formKey.currentState?.validate() ?? false) {
                Navigator.pop(dialogContext, true);
              }
            },
            child: Text(tr('Payment တင်ပြမည်', 'Submit payment')),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        await widget.api.post(
          '/orders/${order['order_code']}/payment-submissions',
          data: {
            'phone': phone.text.trim(),
            'method': method.text.trim(),
            'reference': reference.text.trim(),
            'referenceLast6': last6.text.trim(),
            'paidDate': date.text.trim(),
            'paidTime': time.text.trim(),
          },
        );
        _message(tr('Payment တင်ပြပြီးပါပြီ။ Admin စစ်ဆေးနေပါမည်။',
            'Payment submitted. An admin will review it.'));
      } catch (error) {
        _message(error.toString());
      }
    }

    phone.dispose();
    method.dispose();
    reference.dispose();
    last6.dispose();
    date.dispose();
    time.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final brand = (_settings['brand_name'] ?? 'HTET KABAR').toString();
    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(brand, style: const TextStyle(fontWeight: FontWeight.w800)),
            Text(
              tr('Digital Services', 'Digital Services'),
              style: const TextStyle(fontSize: 11, color: Colors.white70),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => setState(() => _english = !_english),
            child: Text(_english ? 'မြန်မာ' : 'EN',
                style: const TextStyle(color: Colors.white)),
          ),
          IconButton(
            tooltip: tr('Order များ', 'My orders'),
            onPressed: _showOrders,
            icon: const Icon(Icons.receipt_long),
          ),
          if (_customer != null)
            IconButton(
              tooltip: tr('Logout', 'Sign out'),
              onPressed: _signOut,
              icon: const Icon(Icons.logout),
            ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 32),
                children: [
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Color(0xFF111827), Color(0xFF26364E)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(Icons.auto_awesome,
                            color: Color(0xFFD5AD58), size: 28),
                        const SizedBox(height: 12),
                        Text(
                          tr('သင့်လုပ်ငန်းအတွက် Digital ဝန်ဆောင်မှုများ',
                              'Digital services for your business'),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 21,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          tr('ဝန်ဆောင်မှုရွေးချယ်ပါ။ Order တင်ပါ။ အခြေအနေကို စစ်ဆေးပါ။',
                              'Choose a service, place an order, and track its progress.'),
                          style: const TextStyle(color: Colors.white70),
                        ),
                        const SizedBox(height: 16),
                        if (_customer == null)
                          FilledButton.icon(
                            onPressed: _busy ? null : _signIn,
                            icon: const Icon(Icons.login),
                            label: Text(tr('Google ဖြင့် Login ဝင်ရန်',
                                'Continue with Google')),
                          )
                        else
                          Row(
                            children: [
                              const Icon(Icons.account_circle,
                                  color: Color(0xFFD5AD58)),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  '${_customer?['name'] ?? _customer?['email'] ?? ''}',
                                  style: const TextStyle(color: Colors.white),
                                ),
                              ),
                              TextButton(
                                onPressed: _showOrders,
                                child: Text(tr('Order များ', 'Orders'),
                                    style: const TextStyle(color: Colors.white)),
                              ),
                            ],
                          ),
                      ],
                    ),
                  ),
                  if ((_settings['announcement'] ?? '').toString().isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 14),
                      child: Card(
                        child: ListTile(
                          leading: const Icon(Icons.campaign,
                              color: Color(0xFFB58B3B)),
                          title: Text(_settings['announcement'].toString()),
                        ),
                      ),
                    ),
                  const SizedBox(height: 22),
                  Text(
                    tr('ဝန်ဆောင်မှုများ', 'Our services'),
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                  ),
                  const SizedBox(height: 12),
                  if (_services.isEmpty)
                    Center(
                      child: Padding(
                        padding: const EdgeInsets.all(28),
                        child: Text(tr('ဝန်ဆောင်မှု မရှိသေးပါ။',
                            'No services are available yet.')),
                      ),
                    ),
                  ..._services.map(_serviceCard),
                  const SizedBox(height: 24),
                  Center(
                    child: Text(
                      'HTET KABAR • ${tr('ယုံကြည်စိတ်ချရသော ဝန်ဆောင်မှု', 'Reliable digital services')}',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ),
                ],
              ),
            ),
      floatingActionButton: _busy
          ? const FloatingActionButton(
              onPressed: null,
              child: SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            )
          : null,
    );
  }

  Widget _serviceCard(Map<String, dynamic> service) {
    final packages = (service['packages'] as List<dynamic>? ?? [])
        .map((item) => Map<String, dynamic>.from(item as Map))
        .toList();
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(
                    color: const Color(0xFFF5EBD6),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Center(
                    child: Text(
                      (service['icon'] ?? '✦').toString(),
                      style: const TextStyle(
                        fontSize: 21,
                        color: Color(0xFF8A6828),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    (service['name'] ?? '').toString(),
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
            if ((service['description'] ?? '').toString().isNotEmpty) ...[
              const SizedBox(height: 10),
              Text((service['description']).toString(),
                  style: const TextStyle(color: Colors.black54)),
            ],
            if (packages.isNotEmpty) ...[
              const SizedBox(height: 14),
              ...packages.map((pkg) => Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF7F8FA),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  (pkg['name'] ?? '').toString(),
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700),
                                ),
                                if ((pkg['description'] ?? '')
                                    .toString()
                                    .isNotEmpty)
                                  Text(
                                    pkg['description'].toString(),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.black54,
                                    ),
                                  ),
                                const SizedBox(height: 4),
                                Text(
                                  _money(pkg['price']),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF8A6828),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          FilledButton.tonal(
                            onPressed: _busy
                                ? null
                                : () => _placeOrder(service, pkg),
                            child: Text(tr('ရွေးမည်', 'Choose')),
                          ),
                        ],
                      ),
                    ),
                  )),
            ],
          ],
        ),
      ),
    );
  }
}
