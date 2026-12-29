import ExpoModulesCore
import StoreKit
import UIKit

// StoreKit 2'ye ince bir köprü. Apple'ın imzasını doğrulayamadığımız hiçbir işlem
// JS tarafına geçmez, bu yüzden orada ayrıca makbuz kontrolü yok.
public final class CityStoreModule: Module {
  private let shelf = Shelf()
  private var updates: Task<Void, Never>?

  public func definition() -> ModuleDefinition {
    Name("CityStore")

    Events("onChange")

    // yenileme, iade, aile onayı gibi uygulama dışında olan değişiklikler
    OnCreate {
      self.updates = Task.detached { [weak self] in
        for await _ in StoreKit.Transaction.updates {
          self?.sendEvent("onChange", [:])
        }
      }
    }

    OnDestroy {
      self.updates?.cancel()
    }

    AsyncFunction("products") { (ids: [String]) async throws -> [[String: Any]] in
      let list = try await StoreKit.Product.products(for: ids)
      await self.shelf.put(list)
      return list.map(describe(product:))
    }

    AsyncFunction("purchase") { (id: String) async throws -> [String: Any] in
      guard let product = try await self.shelf.find(id) else {
        return ["status": "unavailable"]
      }
      switch try await product.purchase() {
      case .success(let result):
        guard case .verified(let transaction) = result else {
          return ["status": "unverified"]
        }
        return ["status": "ok", "transaction": describe(transaction: transaction)]
      case .userCancelled:
        return ["status": "cancelled"]
      case .pending:
        return ["status": "pending"]
      @unknown default:
        return ["status": "failed"]
      }
    }

    // şu an geçerli olan abonelik ve tek seferlik alımlar
    AsyncFunction("entitlements") { () async -> [[String: Any]] in
      var list: [[String: Any]] = []
      for await result in StoreKit.Transaction.currentEntitlements {
        if case .verified(let transaction) = result, transaction.revocationDate == nil {
          list.append(describe(transaction: transaction))
        }
      }
      return list
    }

    // parası ödenmiş ama henüz teslim edilmemiş işlemler
    AsyncFunction("unfinished") { () async -> [[String: Any]] in
      var list: [[String: Any]] = []
      for await result in StoreKit.Transaction.unfinished {
        if case .verified(let transaction) = result {
          list.append(describe(transaction: transaction))
        }
      }
      return list
    }

    AsyncFunction("finish") { (id: String) async in
      for await result in StoreKit.Transaction.unfinished {
        if case .verified(let transaction) = result, String(transaction.id) == id {
          await transaction.finish()
          return
        }
      }
    }

    // sadece "geri yükle" düğmesiyle çağrılır, Apple şifre sorabilir
    AsyncFunction("restore") { () async -> Bool in
      do {
        try await AppStore.sync()
        return true
      } catch {
        return false
      }
    }

    AsyncFunction("manage") { () async throws in
      guard let scene = await activeScene() else { return }
      try await AppStore.showManageSubscriptions(in: scene)
    }
  }
}

private actor Shelf {
  private var items: [String: StoreKit.Product] = [:]

  func put(_ list: [StoreKit.Product]) {
    for product in list { items[product.id] = product }
  }

  func find(_ id: String) async throws -> StoreKit.Product? {
    if let product = items[id] { return product }
    let product = try await StoreKit.Product.products(for: [id]).first
    items[id] = product
    return product
  }
}

private func describe(product: StoreKit.Product) -> [String: Any] {
  return [
    "id": product.id,
    "price": product.displayPrice,
    "amount": NSDecimalNumber(decimal: product.price).doubleValue
  ]
}

private func describe(transaction: StoreKit.Transaction) -> [String: Any] {
  var out: [String: Any] = [
    "id": String(transaction.id),
    "productId": transaction.productID,
    "revoked": transaction.revocationDate != nil
  ]
  if let expires = transaction.expirationDate {
    out["expires"] = expires.timeIntervalSince1970 * 1000
  }
  return out
}

@MainActor
private func activeScene() -> UIWindowScene? {
  return UIApplication.shared.connectedScenes
    .compactMap { $0 as? UIWindowScene }
    .first { $0.activationState == .foregroundActive }
}
