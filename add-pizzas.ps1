
$ErrorActionPreference = "Stop"

$api = "http://localhost:5000"
$imageFolder = Join-Path $PSScriptRoot "public/images/menu"

$originHeaders = @{
    Origin = "http://localhost:3000"
}

# =====================================
# VENDOR LOGIN
# =====================================

$email = Read-Host "Vendor email"
$securePassword = Read-Host "Vendor password" -AsSecureString

$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR(
    $securePassword
)

try {
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR(
        $bstr
    )

    $loginBody = @{
        email = $email
        password = $password
    } | ConvertTo-Json

    $login = Invoke-RestMethod `
        -Uri "$api/api/auth/sign-in/email" `
        -Method Post `
        -ContentType "application/json" `
        -Headers $originHeaders `
        -Body $loginBody `
        -SessionVariable vendorSession
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

    Remove-Variable password -ErrorAction SilentlyContinue
    Remove-Variable loginBody -ErrorAction SilentlyContinue
}

$vendorJwt = Invoke-RestMethod `
    -Uri "$api/api/auth/token" `
    -WebSession $vendorSession `
    -Headers $originHeaders

if (-not $vendorJwt.token) {
    throw "Unable to obtain vendor JWT."
}

$vendorHeaders = @{
    Authorization = "Bearer $($vendorJwt.token)"
    Origin = "http://localhost:3000"
}

Write-Host "Vendor authenticated." -ForegroundColor Green

# =====================================
# EXISTING PRODUCTS
# =====================================

$existing = Invoke-RestMethod `
    -Uri "$api/api/menu/vendor/my-items" `
    -Headers $vendorHeaders

if (-not $existing.success) {
    throw "Unable to verify existing vendor items."
}

$existingNames = @(
    $existing.data |
    ForEach-Object { $_.itemName }
)

# =====================================
# NEW PIZZA CATALOG
# =====================================

$pizzas = @(

    @{
        itemName = "Margherita Pizza"
        category = "Classic Pizzas"
        description = "Classic mozzarella, tomato sauce and fresh basil."
        price = 450
        image = "margherita.jpg"
    },

    @{
        itemName = "Pepperoni Pizza"
        category = "Meat Lovers"
        description = "Pepperoni with mozzarella and rich tomato sauce."
        price = 650
        image = "pepperoni.jpg"
    },

    @{
        itemName = "BBQ Chicken Pizza"
        category = "Meat Lovers"
        description = "Grilled chicken, BBQ sauce, onion and mozzarella."
        price = 690
        image = "bbq-chicken.jpg"
    },

    @{
        itemName = "Four Cheese Pizza"
        category = "Specialty / Gourmet Pizzas"
        description = "A delicious combination of four cheeses."
        price = 750
        image = "four-cheese.jpg"
    },

    @{
        itemName = "Meat Lovers Pizza"
        category = "Meat Lovers"
        description = "A hearty pizza with assorted meat toppings."
        price = 850
        image = "meat-lovers.jpg"
    },

    @{
        itemName = "Veggie Delight Pizza"
        category = "Vegetarian Pizzas"
        description = "Fresh vegetables, olives and mozzarella cheese."
        price = 490
        image = "veggie-delight.jpg"
    },

    @{
        itemName = "Spicy Chicken Pizza"
        category = "Meat Lovers"
        description = "Spicy chicken, peppers and melted cheese."
        price = 620
        image = "spicy-chicken.jpg"
    },

    @{
        itemName = "Mushroom Cheese Pizza"
        category = "Vegetarian Pizzas"
        description = "Mushrooms with creamy mozzarella cheese."
        price = 580
        image = "mushroom-cheese.jpg"
    },

    @{
        itemName = "Mexican Hot Pizza"
        category = "Specialty / Gourmet Pizzas"
        description = "Spicy peppers and Mexican-inspired toppings."
        price = 720
        image = "mexican-hot.jpg"
    },

    @{
        itemName = "Italian Supreme Pizza"
        category = "Specialty / Gourmet Pizzas"
        description = "Italian-inspired pizza with assorted toppings."
        price = 890
        image = "italian-supreme.jpg"
    },

    @{
        itemName = "Chicken Alfredo Pizza"
        category = "Specialty / Gourmet Pizzas"
        description = "Chicken with creamy Alfredo sauce and cheese."
        price = 790
        image = "chicken-alfredo.jpg"
    }

)

# =====================================
# UPLOAD PRODUCTS
# =====================================

$location = Read-Host "Restaurant location (example: Uttara, Dhaka)"

if ([string]::IsNullOrWhiteSpace($location)) {
    throw "Restaurant location is required."
}

$added = 0
$skipped = 0
$failed = 0

foreach ($pizza in $pizzas) {

    $name = $pizza.itemName

    if ($existingNames -contains $name) {
        Write-Host "Already exists: $name" -ForegroundColor Yellow
        $skipped++
        continue
    }

    $imagePath = Join-Path $imageFolder $pizza.image

    if (-not (Test-Path -LiteralPath $imagePath -PathType Leaf)) {
        Write-Host "Missing image: $($pizza.image)" -ForegroundColor Yellow
        $skipped++
        continue
    }

    Write-Host "Uploading $name..." -ForegroundColor Cyan

    $response = curl.exe `
        --silent `
        --show-error `
        --fail-with-body `
        --request POST `
        "$api/api/menu" `
        --header "Authorization: Bearer $($vendorJwt.token)" `
        --header "Origin: http://localhost:3000" `
        --form-string "itemName=$name" `
        --form-string "category=$($pizza.category)" `
        --form-string "description=$($pizza.description)" `
        --form-string "price=$($pizza.price)" `
        --form-string "location=$location" `
        --form "image=@$imagePath;type=image/jpeg"

    if ($LASTEXITCODE -ne 0) {

        Write-Host "Failed: $name" -ForegroundColor Red
        Write-Host ($response -join "`n")

        $failed++
        continue
    }

    try {
        $result = ($response -join "`n") | ConvertFrom-Json

        if ($result.success) {
            Write-Host "Added: $name" -ForegroundColor Green

            $existingNames += $name
            $added++
        }
        else {
            Write-Host "Rejected: $name" -ForegroundColor Red
            $failed++
        }
    }
    catch {
        Write-Host "Could not verify: $name" -ForegroundColor Red
        $failed++
    }
}

# =====================================
# RESULT
# =====================================

Write-Host ""
Write-Host "================================"
Write-Host "PIZZAHUB UPLOAD SUMMARY"
Write-Host "================================"

Write-Host "Added: $added" -ForegroundColor Green
Write-Host "Skipped: $skipped" -ForegroundColor Yellow
Write-Host "Failed: $failed" -ForegroundColor Red

Write-Host ""
Write-Host "Approve new items from Admin Dashboard."
