Pod::Spec.new do |s|
  s.name           = 'CityStore'
  s.version        = '1.0.0'
  s.summary        = 'StoreKit 2 köprüsü'
  s.description    = 'CityStacker satın almaları için StoreKit 2 köprüsü'
  s.license        = 'UNLICENSED'
  s.author         = 'CityStacker'
  s.homepage       = 'https://github.com/geniuseyis/CityStacker'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
