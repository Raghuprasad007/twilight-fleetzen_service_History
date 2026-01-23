# 🔐 How to Create Gmail App Password

**Step-by-step guide to create a Gmail App Password for your document expiry notification system.**

---

## 📋 What is an App Password?

An **App Password** is a special 16-character password that allows third-party apps (like Supabase Edge Functions) to access your Gmail account securely. It's different from your regular Gmail password and is required when using 2-Step Verification.

---

## ✅ Prerequisites

**Before you can create an App Password, you MUST have:**
- ✅ 2-Step Verification enabled on your Google Account
- ✅ Access to your Gmail account

**If you don't have 2-Step Verification enabled, we'll enable it first!**

---

## 🚀 Step-by-Step Instructions

### Step 1: Enable 2-Step Verification (If Not Already Enabled)

1. **Go to Google Account**: https://myaccount.google.com/
2. **Sign in** with your Gmail account
3. **Click "Security"** (left sidebar, or click the shield icon)
4. **Find "2-Step Verification"** section
5. **Click "2-Step Verification"**
6. **Follow Google's instructions** to set it up:
   - You'll need your phone number
   - Google will send you a verification code
   - Enter the code to verify
7. **Complete the setup**
8. ✅ **2-Step Verification is now enabled!**

### Step 2: Go to App Passwords Page

**Option A: Direct Link (Easiest)**
- Go directly to: https://myaccount.google.com/apppasswords
- Sign in if prompted

**Option B: Through Google Account**
1. Go to: https://myaccount.google.com/
2. Click **"Security"** (left sidebar)
3. Scroll down to find **"App Passwords"** section
4. Click **"App Passwords"**

### Step 3: Create App Password

1. **You'll see a page titled "App Passwords"**
2. **If prompted, sign in again** (Google may ask for your password)
3. **Select App**: 
   - Click the dropdown menu
   - Select **"Mail"**
4. **Select Device**:
   - Click the dropdown menu
   - Select **"Other (Custom name)"**
5. **Enter Name**:
   - Type: `Twilight FleetZen` (or any name you prefer)
   - This helps you identify what this password is for
6. **Click "Generate"** button

### Step 4: Copy the App Password

1. **Google will show you a 16-character password**
   - It will look like: `abcd efgh ijkl mnop` (with spaces)
   - Or: `abcdefghijklmnop` (without spaces)
2. **⚠️ IMPORTANT: Copy this password NOW!**
   - You can only see it once
   - If you close this page, you won't be able to see it again
3. **Remove the spaces** (if any):
   - Original: `abcd efgh ijkl mnop`
   - Remove spaces: `abcdefghijklmnop`
4. **Save it somewhere safe**:
   - Password manager (recommended)
   - Secure note
   - Text file (keep it secure!)
5. **Click "Done"**

---

## 📝 Example

**What you'll see:**

```
App Password Generated

Your app password for Mail on Other (Custom name) - Twilight FleetZen:

abcd efgh ijkl mnop

⚠️ Copy this password now. You won't be able to see it again.

[Copy] [Done]
```

**What to save:**
- Remove spaces: `abcdefghijklmnop`
- This is your 16-character App Password

---

## ✅ Verification

**To verify your App Password works:**

1. **Go to your Supabase project**
2. **Settings → Edge Functions → Secrets**
3. **Add secret:**
   - Name: `GMAIL_APP_PASSWORD`
   - Value: Your 16-character password (no spaces)
4. **Save**
5. **Test the Edge Function** - if it works, your App Password is correct!

---

## 🔄 Creating Multiple App Passwords

**You can create multiple App Passwords for different purposes:**

- **Production**: `Twilight FleetZen - Production`
- **Staging**: `Twilight FleetZen - Staging`
- **Testing**: `Twilight FleetZen - Testing`

**Each will have a different 16-character password.**

---

## 🆘 Troubleshooting

### Issue: "App Passwords" option is not visible

**Solution:**
- Make sure 2-Step Verification is enabled
- Try refreshing the page
- Make sure you're signed in to the correct Google Account

### Issue: "App Passwords" is grayed out

**Solution:**
- You need to enable 2-Step Verification first
- Go back to Step 1 and enable it

### Issue: I lost my App Password

**Solution:**
1. Go back to: https://myaccount.google.com/apppasswords
2. You'll see a list of your App Passwords
3. Find the one you need (by name)
4. Click the trash icon to delete it
5. Create a new one following Step 3

### Issue: App Password not working

**Solutions:**
1. **Check for spaces**: Make sure you removed all spaces
   - Wrong: `abcd efgh ijkl mnop`
   - Correct: `abcdefghijklmnop`
2. **Verify it's the correct password**: Check you copied the right one
3. **Check 2-Step Verification**: Make sure it's still enabled
4. **Create a new one**: Delete the old one and create a new App Password

---

## 📱 Mobile App Passwords

**If you're using a mobile device:**

1. **Open Google Account app** (or go to myaccount.google.com in browser)
2. **Tap "Security"**
3. **Tap "2-Step Verification"**
4. **Tap "App Passwords"**
5. **Follow the same steps** as above

---

## 🔒 Security Best Practices

1. **Don't share your App Password** with anyone
2. **Use different App Passwords** for different purposes
3. **Delete unused App Passwords** when no longer needed
4. **Store passwords securely** (password manager recommended)
5. **Regularly review** your App Passwords in Google Account

---

## ✅ Quick Checklist

- [ ] 2-Step Verification enabled
- [ ] Went to App Passwords page
- [ ] Selected "Mail" as app
- [ ] Selected "Other (Custom name)" as device
- [ ] Entered name: `Twilight FleetZen`
- [ ] Clicked "Generate"
- [ ] Copied the 16-character password
- [ ] Removed spaces (if any)
- [ ] Saved password securely
- [ ] Added to Supabase secrets as `GMAIL_APP_PASSWORD`

---

## 🎯 Next Steps

Once you have your App Password:

1. **Add it to Supabase Secrets**:
   - Go to Supabase Dashboard
   - Settings → Edge Functions → Secrets
   - Add: `GMAIL_APP_PASSWORD` = your 16-character password

2. **Test the Edge Function**:
   - Invoke the function
   - Check if emails are sent successfully

3. **If using staging**, create a separate App Password for your test Gmail account

---

## 📚 Related Guides

- **Full Setup Guide**: `STEP_BY_STEP_SETUP.md`
- **Staging Setup**: `STAGING_DIFFERENT_GMAIL_SETUP.md`
- **Troubleshooting**: Check error messages in function logs

---

**Need help?** If you get stuck at any step, let me know which step and what error you see!
