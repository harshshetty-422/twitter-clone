# Home Feed API live check

The user confirms the live API verification passed 16/16, including account identity and verified email, own/followed/unrelated/unfollowed behavior, response contract and private no-store headers. The user reports database cleanup found zero temporary posts, follow relationships and follow notifications, and the original follow relationship was restored. These results were not independently rerun during documentation finalization. Live multi-page HTTP pagination remains unverified. The procedure below is retained for future controlled verification.

Use the two previously verified, onboarded test accounts A and B and the existing verified login/session procedure. Confirm the local API points to the intended project. Never paste credentials or tokens into chat, URLs, files, shell commands or logs. Use a private PowerShell session with transcription and HTTP header logging disabled. `Read-Host -AsSecureString` below does not echo the token; converting it to a string is necessary for the HTTP header, and memory erasure cannot be guaranteed.

Before changing anything, record A's verified account ID and both usernames using the previously verified account identity procedure. Record whether A follows B using B's profile, and preserve that original relationship. Create one clearly identified temporary text post under each account using the existing UI. Record their IDs; these must be recent enough to appear in the first 20 feed results. Do not alter or delete pre-existing content. Do not change the follow relationship until the script records its original state. If identity, relationship, or fixture state is uncertain, stop and inspect before continuing.

In PowerShell, enter the non-secret IDs/usernames, the exact HTTPS Supabase origin independently verified against the intended project, its existing publishable key, and A's access token only at prompts. Do not use a service-role or secret key. The origin must be the same project configured for the local API; the HTTPS format check alone cannot establish project identity. No automatic redirects are allowed; missing cache headers produce a failed check rather than an exception. The script does not print keys, tokens or response bodies.

```powershell
$base = 'http://localhost:3001'
$usernameA = Read-Host 'Account A username'
$usernameB = Read-Host 'Account B username'
$expectedA = Read-Host 'Verified account A UUID'
$expectedB = Read-Host 'Verified account B UUID'
$postA = Read-Host 'Temporary account A post UUID'
$postB = Read-Host 'Temporary account B post UUID'
$supabaseOrigin = Read-Host 'Verified intended Supabase HTTPS origin (no path)'
$parsedOrigin = $null
if (-not [uri]::TryCreate($supabaseOrigin, [UriKind]::Absolute, [ref]$parsedOrigin) -or
    $parsedOrigin.Scheme -ne 'https' -or $parsedOrigin.UserInfo -ne '' -or
    $parsedOrigin.AbsolutePath -ne '/' -or $parsedOrigin.Query -ne '' -or $parsedOrigin.Fragment -ne '') {
  throw 'Invalid Supabase HTTPS origin; stop.'
}
$keySecret = Read-Host 'Existing Supabase publishable key' -AsSecureString
$keyPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($keySecret)
try { $publishableKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($keyPtr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($keyPtr) }
if (-not $publishableKey.StartsWith('sb_publishable_')) { throw 'Expected a publishable key; stop.' }
$secret = Read-Host 'Account A access token' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try { $token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$handler = [System.Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect = $false
$client = [System.Net.Http.HttpClient]::new($handler)
$authRequest = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Get, "$($parsedOrigin.GetLeftPart([UriPartial]::Authority))/auth/v1/user")
$authRequest.Headers.Authorization = [System.Net.Http.Headers.AuthenticationHeaderValue]::new('Bearer', $token)
[void]$authRequest.Headers.TryAddWithoutValidation('apikey', $publishableKey)
try {
  $authResponse = $client.SendAsync($authRequest).GetAwaiter().GetResult()
  try {
    if ([int]$authResponse.StatusCode -ne 200) { throw 'Supabase Auth identity verification failed; stop.' }
    $authUser = $authResponse.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json
    if ($authUser.id -ne $expectedA) { throw 'Access token does not belong to account A; stop.' }
  } finally { $authResponse.Dispose() }
} finally { $authRequest.Dispose() }
function Get-ApiResult([string] $path, [string] $bearer) {
  $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Get, "$base$path")
  if ($bearer) { $request.Headers.Authorization = [System.Net.Http.Headers.AuthenticationHeaderValue]::new('Bearer', $bearer) }
  try {
    $response = $client.SendAsync($request).GetAwaiter().GetResult()
    try {
      $text = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
      $cache = $response.Headers.CacheControl
      [pscustomobject]@{ Status = [int]$response.StatusCode; Cache = if ($null -eq $cache) { '' } else { $cache.ToString() }; Body = ($text | ConvertFrom-Json) }
    } finally { $response.Dispose() }
  } finally { $request.Dispose() }
}
$profileA = Get-ApiResult "/api/profiles/$([uri]::EscapeDataString($usernameA))" $token
$profileB = Get-ApiResult "/api/profiles/$([uri]::EscapeDataString($usernameB))" $token
$identityOK = ($profileA.Status -eq 200 -and $profileA.Body.data.id -eq $expectedA -and $profileA.Body.data.username -eq $usernameA -and $profileB.Status -eq 200 -and $profileB.Body.data.id -eq $expectedB -and $profileB.Body.data.username -eq $usernameB)
if (-not $identityOK) { throw 'Account identity check failed; stop and inspect before continuing.' }
# Record this value only after verifying the token belongs to A and before changing the relationship.
$originalFollowing = [bool]$profileB.Body.data.isFollowing
Write-Host "Original A-follows-B state: $originalFollowing. If true, unfollow B now; otherwise leave unchanged."
```

After A is confirmed not to follow B, run:

```powershell
$none = Get-ApiResult '/api/feed' ''
$bad = Get-ApiResult '/api/feed' 'invalid.invalid.invalid'
$malformed = Get-ApiResult '/api/feed?cursor=invalid' $token
$before = Get-ApiResult '/api/feed' $token
$items = @($before.Body.data.items)
[pscustomobject]@{
  NoAuth401 = $none.Status -eq 401
  InvalidAuth401 = $bad.Status -eq 401
  InvalidCursor400 = ($malformed.Status -eq 400 -and $malformed.Body.error.code -eq 'INVALID_REQUEST' -and $malformed.Body.error.message -eq 'Invalid request')
  Feed200 = $before.Status -eq 200
  PrivateNoStore = ($before.Cache -match '\bprivate\b' -and $before.Cache -match '\bno-store\b')
  Envelope = ($null -ne $before.Body.data.items -and $null -ne $before.Body.data.PSObject.Properties['nextCursor'] -and $items.Count -le 20)
  OwnPost = @($items.id) -contains $postA
  UnrelatedExcluded = @($items.id) -notcontains $postB
}
```

All values must be true. Separately inspect the two fixture records locally for the expected Post fields and author IDs, without publishing private response data. If a fixture is outside the first page, absence is inconclusive; use a newer fixture or traverse pages before interpreting the result.

Have A follow B via the existing UI, then run:

```powershell
$followed = Get-ApiResult '/api/feed' $token
[pscustomobject]@{ Status200 = $followed.Status -eq 200; OwnPost = @($followed.Body.data.items.id) -contains $postA; FollowedPost = @($followed.Body.data.items.id) -contains $postB }
```

Have A unfollow B and run:

```powershell
$unfollowed = Get-ApiResult '/api/feed' $token
[pscustomobject]@{ Status200 = $unfollowed.Status -eq 200; OwnPost = @($unfollowed.Body.data.items.id) -contains $postA; UnfollowedExcluded = @($unfollowed.Body.data.items.id) -notcontains $postB }
```

All values must be true. Delete only the two identified fixture posts as their respective owners. Restore A's original follow relationship recorded in `$originalFollowing` (follow B again only if originally true); verify the relationship and both deletions. On an uncertain mutation outcome, inspect state before retrying. Dispose the client and close the private shell:

```powershell
$client.Dispose()
Remove-Variable token,secret,ptr,publishableKey,keySecret,keyPtr,authUser,client,handler -ErrorAction SilentlyContinue
```

This does not establish live multi-page cursor behavior or repeat isolated-database performance testing. A real next-cursor traversal with tied timestamps and microsecond precision remains a separate live verification gap.
