package app.wedaj;

import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.Manifest;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.graphics.Color;
import android.graphics.BitmapFactory;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.Intent;
import android.net.Uri;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ImageView;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.DataOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import com.google.firebase.messaging.FirebaseMessaging;

/** Native Android UI for Wedaj. All data and identity remain on the existing Wedaj backend. */
public class MainActivity extends AppCompatActivity {
    private static final String BASE = "https://wedaj.vercel.app";
    private static final int GREEN = Color.rgb(0, 113, 62);
    private static final int INK = Color.rgb(26, 35, 31);
    private static final int MUTED = Color.rgb(95, 108, 100);
    private static final int BG = Color.rgb(245, 248, 245);
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private SharedPreferences prefs;
    private LinearLayout root;
    private String tab = "discover";
    private String userName = "";
    private String userRole = "CUSTOMER";
    private JSONObject nativeConfig = new JSONObject();
    private boolean pushStarted = false;
    private String pendingLocationBooking = null;
    private Uri pickedIdPhoto, pickedSelfie;
    private int pendingPicker = 0;
    private Button pendingNearbyButton;
    private String notificationDestination;

    private interface Done { void accept(JSONObject value, String error); }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        notificationDestination = getIntent().getStringExtra("wedaj_destination");
        try {
            MasterKey key = new MasterKey.Builder(this).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build();
            prefs = EncryptedSharedPreferences.create(this, "wedaj_native_secure", key, EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV, EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
        } catch (Exception e) {
            new AlertDialog.Builder(this).setTitle("Secure storage unavailable").setMessage("Wedaj couldn't open Android's encrypted storage. Update Android System WebView and try again.").setPositiveButton("Close", (d, w) -> finish()).show();
            return;
        }
        ensureNotificationChannel();
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(Color.WHITE);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        api("GET", "/api/native/auth", null, (value, error) -> {
            if (error != null) showLogin();
            else {
                JSONObject user = value.optJSONObject("user");
                if (user == null) showLogin();
                else { userName = user.optString("name", ""); userRole = user.optString("role", "CUSTOMER"); loadConfig(); routeNotification(); }
            }
        });
    }

    private void routeNotification(){String destination=notificationDestination;notificationDestination=null;if(destination!=null&&destination.contains("/messages/")){String[] parts=destination.split("/messages/",2);if(parts.length>1&&!parts[1].isEmpty()){tab="messages";openChat(parts[1].split("[?#]",2)[0]);return;}}if(destination!=null&&destination.contains("/bookings/")){tab="bookings";}showHome();}
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);notificationDestination=intent.getStringExtra("wedaj_destination");if(!userName.isEmpty())routeNotification();}

    private void api(String method, String path, JSONObject body, Done done) {
        network.execute(() -> {
            JSONObject result = null; String error = null; HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(BASE + path).openConnection();
                connection.setRequestMethod(method); connection.setConnectTimeout(12000); connection.setReadTimeout(16000);
                connection.setRequestProperty("Accept", "application/json");
                String cookie = prefs.getString("cookie", "");
                if (!cookie.isEmpty()) connection.setRequestProperty("Cookie", cookie);
                if (body != null) {
                    connection.setDoOutput(true); connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    try (OutputStream out = connection.getOutputStream()) { out.write(body.toString().getBytes("UTF-8")); }
                }
                String setCookie = connection.getHeaderField("Set-Cookie");
                if (setCookie != null && setCookie.startsWith("wedaj_session=")) prefs.edit().putString("cookie", setCookie.split(";", 2)[0]).apply();
                int status = connection.getResponseCode();
                InputStream stream = status < 400 ? connection.getInputStream() : connection.getErrorStream();
                StringBuilder text = new StringBuilder();
                if (stream != null) try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, "UTF-8"))) { String line; while ((line = reader.readLine()) != null) text.append(line); }
                result = text.length() == 0 ? new JSONObject() : new JSONObject(text.toString());
                if (status >= 400) error = result.optString("error", "Request failed. Please try again.");
            } catch (Exception e) { error = "Can't reach Wedaj right now. Check your internet and try again."; }
            finally { if (connection != null) connection.disconnect(); }
            final JSONObject value = result; final String message = error;
            runOnUiThread(() -> done.accept(value == null ? new JSONObject() : value, message));
        });
    }

    private void loadPhoto(String path,ImageView target){network.execute(()->{HttpURLConnection c=null;android.graphics.Bitmap bitmap=null;try{c=(HttpURLConnection)new URL(BASE+path).openConnection();c.setConnectTimeout(8000);c.setReadTimeout(10000);String cookie=prefs.getString("cookie","");if(!cookie.isEmpty())c.setRequestProperty("Cookie",cookie);if(c.getResponseCode()==200)bitmap=BitmapFactory.decodeStream(c.getInputStream());}catch(Exception ignored){}finally{if(c!=null)c.disconnect();}android.graphics.Bitmap image=bitmap;if(image!=null)runOnUiThread(()->target.setImageBitmap(image));});}

    private JSONObject json(String... pairs) {
        JSONObject out = new JSONObject();
        try { for (int i = 0; i + 1 < pairs.length; i += 2) out.put(pairs[i], pairs[i + 1]); }
        catch (Exception ignored) { }
        return out;
    }

    private JSONObject json(String key, boolean value) {
        JSONObject out = new JSONObject();
        try { out.put(key, value); } catch (Exception ignored) {}
        return out;
    }

    private void showLogin() {
        beginScreen(); header("Wedaj", "Find a trusted local companion");
        EditText contact = input("Phone number or email", false); EditText password = input("Password", true);
        root.addView(contact); root.addView(password); gap(8);
        Button signIn = button("Sign in", true); root.addView(signIn);
        TextView error = text("", 14, Color.rgb(165, 45, 45)); root.addView(error);
        signIn.setOnClickListener(v -> { hideKeyboard(); error.setText("Signing in…"); JSONObject data = json("contact", contact.getText().toString(), "password", password.getText().toString()); api("POST", "/api/native/auth", data, (value, message) -> { if (message != null) error.setText(message); else { JSONObject u = value.optJSONObject("user"); userName = u == null ? "" : u.optString("name", ""); userRole = u == null ? "CUSTOMER" : u.optString("role", "CUSTOMER"); loadConfig(); routeNotification(); } }); });
        TextView forgot = text("Forgot password? Reset it at wedaj.vercel.app/forgot.", 13, MUTED); root.addView(forgot);forgot.setOnClickListener(v->{try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(BASE+"/forgot")));}catch(Exception ignored){}});
        Button create = button("Create an account", false); root.addView(create); create.setOnClickListener(v -> showSignup(false));
    }

    private void showSignup(boolean codeStep) {
        beginScreen(); header("Join Wedaj", codeStep ? "Enter the code we sent you" : "Create your account");
        if (codeStep) {
            EditText code = input("Verification code", false); root.addView(code);
            Button verify = button("Verify and continue", true); root.addView(verify);
            TextView error = text("", 14, Color.rgb(165, 45, 45)); root.addView(error);
            verify.setOnClickListener(v -> api("POST", "/api/native/auth", json("action", "signup-verify", "code", code.getText().toString()), (value, message) -> { if (message != null) error.setText(message); else { JSONObject u = value.optJSONObject("user"); userName = u == null ? "" : u.optString("name", ""); userRole = u == null ? "CUSTOMER" : u.optString("role", "CUSTOMER"); loadConfig(); showHome(); } }));
            return;
        }
        EditText name = input("First name", false), contact = input("Phone (09…/07…) or email", false), password = input("Password (8+ characters)", true);
        root.addView(name); root.addView(contact); root.addView(password);
        Spinner role = spinner(new String[]{"I want to find a companion", "I want to be a companion"}); root.addView(role);
        Button create = button("Create account", true); root.addView(create);
        TextView error = text("", 14, Color.rgb(165, 45, 45)); root.addView(error);
        create.setOnClickListener(v -> {
            hideKeyboard(); JSONObject data = json("action", "signup-start", "name", name.getText().toString(), "contact", contact.getText().toString(), "password", password.getText().toString(), "gender", "UNSPECIFIED");
            try { data.put("wantsCompanion", role.getSelectedItemPosition() == 1); } catch (Exception ignored) { }
            error.setText("Creating your account…"); api("POST", "/api/native/auth", data, (value, message) -> { if (message != null) error.setText(message); else if (value.optBoolean("needsCode")) showSignup(true); else { JSONObject u = value.optJSONObject("user"); userName = u == null ? "" : u.optString("name", ""); userRole = u == null ? "CUSTOMER" : u.optString("role", "CUSTOMER"); loadConfig(); routeNotification(); } });
        });
    }

    private void loadConfig() { api("GET", "/api/native/config", null, (value, error) -> { if (error == null) nativeConfig = value; }); }

    private void showHome() {
        enablePush();
        beginScreen();
        LinearLayout top = new LinearLayout(this); top.setGravity(Gravity.CENTER_VERTICAL); top.setOrientation(LinearLayout.HORIZONTAL);
        TextView brand = text("Wedaj", 24, GREEN); brand.setTypeface(null, Typeface.BOLD); top.addView(brand, new LinearLayout.LayoutParams(0, -2, 1));
        TextView greeting = text("Hi, " + userName, 14, MUTED); top.addView(greeting); root.addView(top);
        TextView subtitle = text("Meet someone new, safely.", 15, MUTED); root.addView(subtitle); gap(14);
        LinearLayout nav = new LinearLayout(this); nav.setOrientation(LinearLayout.HORIZONTAL);
        String[] tabs = {"discover", "bookings", "messages", "profile"}; String[] labels = {"Discover", "Bookings", "Messages", "Profile"};
        for (int i = 0; i < tabs.length; i++) { final String target = tabs[i]; Button item = button(labels[i], target.equals(tab)); item.setTextSize(12); nav.addView(item, new LinearLayout.LayoutParams(0, -2, 1)); item.setOnClickListener(v -> { tab = target; showHome(); }); }
        root.addView(nav); gap(12);
        if ("discover".equals(tab)) loadDiscover(""); else if ("bookings".equals(tab)) loadBookings(); else if ("messages".equals(tab)) loadConversations(); else showProfile();
    }

    private void loadDiscover(String area) {
        Button nearby=button(area.isEmpty()?"Find companions near me":"Nearby: "+area+" · Change",false);root.addView(nearby);
        nearby.setOnClickListener(v->{if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED&&checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED){pendingNearbyButton=nearby;requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},203);}else findNearby(nearby);});
        String path="/api/native/companions"+(area.isEmpty()?"":"?area="+URLEncoder.encode(area,java.nio.charset.StandardCharsets.UTF_8));
        api("GET", path, null, (value, error) -> {
            if (error != null) { root.addView(text(error, 14, Color.RED)); return; }
            JSONArray people = value.optJSONArray("companions");
            if (people == null || people.length() == 0) { root.addView(text("No companions are listed yet. Please check again soon.", 15, MUTED)); return; }
            for (int i = 0; i < people.length(); i++) {
                JSONObject p = people.optJSONObject(i); if (p == null) continue;
                LinearLayout card = card(); TextView name = text(p.optString("name") + (p.isNull("age") ? "" : ", " + p.optInt("age")), 18, INK); name.setTypeface(null, Typeface.BOLD); card.addView(name);
                if(!p.isNull("photoUrl")){ImageView photo=new ImageView(this);photo.setScaleType(ImageView.ScaleType.CENTER_CROP);LinearLayout.LayoutParams photoParams=new LinearLayout.LayoutParams(-1,(int)(190*getResources().getDisplayMetrics().density));photo.setBackground(round(0xffedf2ee,0xffedf2ee,16));card.addView(photo,0,photoParams);loadPhoto(p.optString("photoUrl"),photo);}
                if (!p.optString("headline").isEmpty()) card.addView(text(p.optString("headline"), 14, GREEN));
                card.addView(text(p.optString("bio"), 14, MUTED));
                card.addView(text(p.optString("areas") + " · " + p.optString("hourlyRate") + " ETB/hour", 13, MUTED));
                LinearLayout actions = new LinearLayout(this); Button message = button("Message", false); Button book = button("Request a meeting", true); actions.addView(message, new LinearLayout.LayoutParams(0, -2, 1)); actions.addView(book, new LinearLayout.LayoutParams(0, -2, 1)); card.addView(actions);
                message.setOnClickListener(v -> requestConversation(p.optString("id"), false));
                book.setOnClickListener(v -> bookingDialog(p));
                root.addView(card); gap(8);
            }
        });
    }

    private void findNearby(Button nearby){nearby.setText("Finding your area…");api("GET","/api/native/areas",null,(areas,err)->{
        if(err!=null){toast(err);nearby.setText("Find companions near me");return;}Location location=lastLocation();if(location==null){toast("Turn on location and try again.");nearby.setText("Find companions near me");return;}
        JSONArray rows=areas.optJSONArray("areas");if(rows==null){toast("Nearby areas are unavailable.");return;}String closest="";float distance=Float.MAX_VALUE;
        for(int i=0;i<rows.length();i++){JSONObject a=rows.optJSONObject(i);if(a==null)continue;float[] d=new float[1];Location.distanceBetween(location.getLatitude(),location.getLongitude(),a.optDouble("lat"),a.optDouble("lng"),d);if(d[0]<distance){distance=d[0];closest=a.optString("name");}}
        if(closest.isEmpty()){toast("We couldn't identify a nearby area.");return;}tab="discover";beginScreen();header("Companions nearby","Your exact location is not shared with companions.");loadDiscover(closest);
    });}

    private void bookingDialog(JSONObject person) {
        api("GET", "/api/native/venues", null, (value, error) -> {
            if (error != null) { toast(error); return; }
            JSONArray venues = value.optJSONArray("venues"); if (venues == null || venues.length() == 0) { toast("No checked meeting places are available right now."); return; }
            LinearLayout form = new LinearLayout(this); form.setOrientation(LinearLayout.VERTICAL); form.setPadding(30, 10, 30, 0);
            JSONArray categories = person.optJSONArray("categories"); List<String> categoryCodes = new ArrayList<>(), categoryLabels = new ArrayList<>();
            if (categories != null) for (int i=0; i<categories.length(); i++) { String c=categories.optString(i); categoryCodes.add(c); categoryLabels.add(c.replace('_',' ').toLowerCase()); }
            Spinner category = spinner(categoryLabels.toArray(new String[0])); form.addView(text("Activity", 13, MUTED)); form.addView(category);
            List<JSONObject> venueRows = new ArrayList<>(); List<String> venueLabels = new ArrayList<>();
            for (int i=0; i<venues.length(); i++) { JSONObject place=venues.optJSONObject(i); if (place != null) { venueRows.add(place); venueLabels.add(place.optString("name")+" · "+place.optString("area")); } }
            Spinner venue = spinner(venueLabels.toArray(new String[0])); form.addView(text("Public meeting place", 13, MUTED)); form.addView(venue);
            Spinner hours = spinner(new String[]{"1 hour", "2 hours", "3 hours", "4 hours"}); form.addView(text("Duration", 13, MUTED)); form.addView(hours);
            TextView when = text("Choose date and time", 15, INK); Button chooseTime = button("Choose meeting time", false); form.addView(chooseTime); form.addView(when);
            final LocalDateTime[] selected = {null};
            chooseTime.setOnClickListener(v -> {
                java.util.Calendar cal=java.util.Calendar.getInstance();
                new DatePickerDialog(this,(view,year,month,day)->new TimePickerDialog(this,(time,hour,minute)->{selected[0]=LocalDateTime.of(year,month+1,day,hour,minute); when.setText(selected[0].format(DateTimeFormatter.ofPattern("EEE, d MMM · h:mm a")));},cal.get(java.util.Calendar.HOUR_OF_DAY),0,false).show(),cal.get(java.util.Calendar.YEAR),cal.get(java.util.Calendar.MONTH),cal.get(java.util.Calendar.DAY_OF_MONTH)).show();
            });
            new AlertDialog.Builder(this).setTitle("Request a meeting").setView(form).setNegativeButton("Cancel",null).setPositiveButton("Send request",(dialog,which)->{
                if(selected[0]==null || venueRows.isEmpty() || categoryCodes.isEmpty()){toast("Choose an activity, place, date and time first.");return;}
                JSONObject place=venueRows.get(venue.getSelectedItemPosition()); String start=selected[0].atZone(ZoneId.of("Africa/Addis_Ababa")).toInstant().toString();
                JSONObject payload=json("companionId",person.optString("id"),"venueId",place.optString("id"),"category",categoryCodes.get(category.getSelectedItemPosition()),"startAt",start,"hours",String.valueOf(hours.getSelectedItemPosition()+1));
                try { payload.put("hours",hours.getSelectedItemPosition()+1); } catch(Exception ignored){}
                api("POST","/api/native/bookings",payload,(result,err)->{if(err!=null)toast(err);else{toast("Meeting request sent. The companion will reply.");tab="bookings";showHome();}});
            }).show();
        });
    }

    private void loadBookings() {
        api("GET", "/api/native/bookings", null, (value, error) -> {
            if (error != null) { root.addView(text(error, 14, Color.RED)); return; }
            JSONArray rows=value.optJSONArray("bookings"); if(rows==null||rows.length()==0){root.addView(text("Your bookings will appear here.",15,MUTED));return;}
            for(int i=0;i<rows.length();i++){
                JSONObject b=rows.optJSONObject(i); if(b==null)continue;
                String status=b.optString("status"), id=b.optString("id"); JSONObject companion=b.optJSONObject("companion"), customer=b.optJSONObject("customer"), venue=b.optJSONObject("venue");
                String other="COMPANION".equals(userRole)?(customer==null?"Customer":customer.optString("name")):(companion==null?"Companion":companion.optString("name"));
                LinearLayout item=card(); TextView title=text(other+" · "+status.replace('_',' '),17,INK);title.setTypeface(null,Typeface.BOLD);item.addView(title);
                item.addView(text(b.optString("category").replace('_',' ')+" · "+b.optString("hours")+" hour(s)",14,MUTED));
                if(venue!=null)item.addView(text(venue.optString("name")+" · "+venue.optString("area"),14,MUTED));
                if("COMPANION".equals(userRole)&&customer!=null){String details=customer.optString("gender").toLowerCase().replace('_',' ');String interests=customer.optString("interests");String languages=customer.optString("languages");if(!interests.isEmpty())details+=" · interests: "+interests;if(!languages.isEmpty())details+=" · speaks "+languages;item.addView(text("Customer profile · "+details,13,MUTED));if(!customer.isNull("photoUrl")){ImageView customerPhoto=new ImageView(this);customerPhoto.setScaleType(ImageView.ScaleType.CENTER_CROP);item.addView(customerPhoto,new LinearLayout.LayoutParams(-1,(int)(150*getResources().getDisplayMetrics().density)));loadPhoto(customer.optString("photoUrl"),customerPhoto);}}
                item.addView(text("ETB "+b.optString("total"),14,GREEN));
                if("REQUESTED".equals(status)&&"COMPANION".equals(userRole)){ LinearLayout choices=new LinearLayout(this); Button yes=button("Accept",true), no=button("Decline",false);choices.addView(yes,new LinearLayout.LayoutParams(0,-2,1));choices.addView(no,new LinearLayout.LayoutParams(0,-2,1));item.addView(choices);yes.setOnClickListener(v->bookingAction(id,"accept",null));no.setOnClickListener(v->bookingAction(id,"decline",null)); }
                if("ACCEPTED".equals(status)&&"CUSTOMER".equals(userRole)&&"cbe".equals(nativeConfig.optString("paymentsMode"))){Button pay=button("I sent CBE payment",true);item.addView(pay);pay.setOnClickListener(v->paymentReferenceDialog(id));}
                if("ACCEPTED".equals(status)||"PAID".equals(status)){Button cancel=button("Cancel booking",false);item.addView(cancel);cancel.setOnClickListener(v->new AlertDialog.Builder(this).setMessage("Cancel this booking?").setNegativeButton("Keep booking",null).setPositiveButton("Cancel",(d,w)->bookingAction(id,"cancel",null)).show());}
                if("PAID".equals(status)||"IN_PROGRESS".equals(status)){Button check=button("Check in with venue code",false);item.addView(check);check.setOnClickListener(v->checkinDialog(id));}
                if("IN_PROGRESS".equals(status)){Button sos=button("SOS · contact safety team",false);sos.setTextColor(Color.rgb(170,35,35));item.addView(sos);sos.setOnClickListener(v->new AlertDialog.Builder(this).setMessage("Send an urgent safety alert with your location to the Wedaj safety team?").setNegativeButton("Cancel",null).setPositiveButton("Send SOS",(d,w)->safetyAlert(id,"sos")).show());Button leave=button("I need to leave",false);item.addView(leave);leave.setOnClickListener(v->safetyAlert(id,"leave"));Button end=button("End meeting",true);item.addView(end);end.setOnClickListener(v->new AlertDialog.Builder(this).setMessage("End this meeting now?").setNegativeButton("Keep meeting",null).setPositiveButton("End meeting",(d,w)->bookingAction(id,"end",null)).show());}
                if(("COMPLETED".equals(status)||"ENDED_EARLY".equals(status))&&"COMPANION".equals(userRole)){Button payout=button("Request withdrawal",true);item.addView(payout);payout.setOnClickListener(v->payoutDialog(id));}
                if(("COMPLETED".equals(status)||"ENDED_EARLY".equals(status))&&!b.optBoolean("hasReviewed")){Button review=button("Rate this meeting",false);item.addView(review);review.setOnClickListener(v->reviewDialog(id));}
                if(!"CANCELLED".equals(status)&&!"DECLINED".equals(status)&&!"EXPIRED".equals(status)){Button report=button("Report a problem",false);item.addView(report);report.setOnClickListener(v->reportDialog(id));}
                root.addView(item);gap(8);
            }
        });
    }

    private void paymentReferenceDialog(String bookingId){EditText ref=input("CBE transaction reference",false);JSONObject account=nativeConfig.optJSONObject("cbe");String details=account==null?"CBE account details are loading. Please try again.":"Send the booking total to CBE account "+account.optString("accountNumber")+" under "+account.optString("accountName")+" before your meeting. Wedaj checks the transfer before confirming the booking.";new AlertDialog.Builder(this).setTitle("Pay Wedaj before the meeting").setMessage(details).setView(ref).setNegativeButton("Cancel",null).setPositiveButton("I sent it",(d,w)->bookingAction(bookingId,"cbe-reference",json("reference",ref.getText().toString()))).show();}
    private void payoutDialog(String bookingId){EditText name=input("CBE account holder name",false);EditText number=input("CBE account number",false);number.setInputType(2);LinearLayout form=new LinearLayout(this);form.setOrientation(LinearLayout.VERTICAL);form.addView(name);form.addView(number);new AlertDialog.Builder(this).setTitle("Request your payout").setMessage("Wedaj will send your payout to this CBE account after checking the meeting status.").setView(form).setNegativeButton("Cancel",null).setPositiveButton("Request",(d,w)->{JSONObject body=json("action","withdraw","accountName",name.getText().toString(),"accountNumber",number.getText().toString());bookingAction(bookingId,"withdraw",body);}).show();}
    private void reviewDialog(String bookingId){EditText stars=input("Stars (1 to 5)",false);stars.setInputType(2);stars.setText("5");EditText comment=input("Optional comment",false);comment.setSingleLine(false);comment.setMinLines(3);LinearLayout form=new LinearLayout(this);form.setOrientation(LinearLayout.VERTICAL);form.addView(stars);form.addView(comment);new AlertDialog.Builder(this).setTitle("Rate your meeting").setView(form).setNegativeButton("Cancel",null).setPositiveButton("Send review",(d,w)->{JSONObject body=json("action","review","comment",comment.getText().toString());try{body.put("stars",Integer.parseInt(stars.getText().toString()));}catch(Exception ignored){}bookingAction(bookingId,"review",body);}).show();}
    private void reportDialog(String bookingId){EditText description=input("What happened?",false);description.setSingleLine(false);description.setMinLines(3);new AlertDialog.Builder(this).setTitle("Report a problem").setView(description).setNegativeButton("Cancel",null).setPositiveButton("Send to safety team",(d,w)->bookingAction(bookingId,"report",json("category","OTHER","reason",description.getText().toString()))).show();}
    private void checkinDialog(String bookingId){EditText code=input("Venue check-in code",false);new AlertDialog.Builder(this).setTitle("Check in").setMessage("Ask the venue staff for the Wedaj check-in code, or use your location at the meetup.").setView(code).setNegativeButton("Use my location",(d,w)->requestLocationCheckin(bookingId)).setNeutralButton("Cancel",null).setPositiveButton("Check in with code",(d,w)->bookingAction(bookingId,"checkin",json("code",code.getText().toString()))).show();}
    private void requestLocationCheckin(String bookingId){
        if(Build.VERSION.SDK_INT>=23&&checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED&&checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED){pendingLocationBooking=bookingId;requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},202);return;}
        Location loc=lastLocation();if(loc==null){toast("Location is unavailable. Turn on location or enter the venue code instead.");return;}
        JSONObject data=json("action","checkin");try{data.put("lat",loc.getLatitude());data.put("lng",loc.getLongitude());}catch(Exception ignored){}bookingAction(bookingId,"checkin",data);
    }
    private Location lastLocation(){try{LocationManager m=(LocationManager)getSystemService(LOCATION_SERVICE);if(m==null)return null;Location best=null;for(String provider:m.getProviders(true)){Location l=m.getLastKnownLocation(provider);if(l!=null&&(best==null||l.getTime()>best.getTime()))best=l;}return best;}catch(SecurityException e){return null;}}

    private void enablePush(){
        if(pushStarted)return;pushStarted=true;
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},201);return;}
        registerPushToken();
    }
    private void ensureNotificationChannel(){if(Build.VERSION.SDK_INT>=Build.VERSION_CODES.O){android.app.NotificationManager manager=getSystemService(android.app.NotificationManager.class);if(manager!=null)manager.createNotificationChannel(new android.app.NotificationChannel("wedaj","Wedaj updates",android.app.NotificationManager.IMPORTANCE_HIGH));}}
    private void safetyAlert(String bookingId,String action){Location l=lastLocation();JSONObject data=json("action",action);if(l!=null)try{data.put("lat",l.getLatitude());data.put("lng",l.getLongitude());}catch(Exception ignored){}bookingAction(bookingId,action,data);}
    private void registerPushToken(){
        try{FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token->{if(token!=null&&!token.isEmpty()){JSONObject body=json("token",token,"platform","android");api("POST","/api/native-push",body,(v,e)->{});}});}catch(Exception ignored){}
    }
    @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] grantResults){super.onRequestPermissionsResult(requestCode,permissions,grantResults);if(requestCode==201){registerPushToken();}else if(requestCode==202&&pendingLocationBooking!=null){String id=pendingLocationBooking;pendingLocationBooking=null;if(grantResults.length>0&&grantResults[0]==PackageManager.PERMISSION_GRANTED)requestLocationCheckin(id);else toast("Location permission is off. You can still check in with the venue code.");}else if(requestCode==203&&pendingNearbyButton!=null){Button button=pendingNearbyButton;pendingNearbyButton=null;if(grantResults.length>0&&grantResults[0]==PackageManager.PERMISSION_GRANTED)findNearby(button);else toast("Location is optional. You can browse companions by area.");}}
    private void bookingAction(String id,String action,JSONObject extra){JSONObject body=extra==null?json("action",action):extra;try{body.put("action",action);}catch(Exception ignored){}api("POST","/api/native/bookings/"+id,body,(v,e)->{if(e!=null)toast(e);else{toast("Booking updated.");showHome();}});}

    private void requestConversation(String companionId,boolean acceptRules){JSONObject body=json("companionId",companionId);if(acceptRules)try{body.put("acceptPlatonicRules",true);}catch(Exception ignored){}api("POST","/api/native/conversations",body,(value,error)->{if(error==null){openChat(value.optString("id"));return;}if(error.contains("strictly platonic")){new AlertDialog.Builder(this).setTitle("A quick safety agreement").setMessage("Wedaj is strictly for platonic friendship. Do not use messages to seek dating, romance, sexual contact or private-room meetups.").setNegativeButton("Not now",null).setPositiveButton("I agree and continue",(d,w)->requestConversation(companionId,true)).show();}else if(error.startsWith("Complete your profile")){new AlertDialog.Builder(this).setMessage(error).setNegativeButton("Later",null).setPositiveButton("Open profile",(d,w)->showProfile()).show();}else toast(error);});}

    private void loadConversations(){api("GET","/api/native/conversations",null,(value,error)->{
        if(error!=null){root.addView(text(error,14,Color.RED));return;} JSONArray rows=value.optJSONArray("conversations");if(rows==null||rows.length()==0){root.addView(text("Your messages will appear here. Open a companion profile to start a conversation.",15,MUTED));return;}
        for(int i=0;i<rows.length();i++){JSONObject c=rows.optJSONObject(i);if(c==null)continue;String id=c.optString("id");LinearLayout item=card();TextView name=text(c.optString("otherName")+(c.optBoolean("unread")?" · New":""),17,INK);name.setTypeface(null,Typeface.BOLD);item.addView(name);item.addView(text(c.optString("lastMessage"),14,MUTED));Button open=button("Open conversation",false);item.addView(open);open.setOnClickListener(v->openChat(id));root.addView(item);gap(8);}
    });}

    private void openChat(String id){api("GET","/api/native/conversations/"+id,null,(value,error)->{
        if(error!=null){toast(error);return;}beginScreen();header(value.optString("otherName","Conversation"),"Messages are checked for contact details to help keep people safe.");JSONArray messages=value.optJSONArray("messages");if(messages!=null)for(int i=0;i<messages.length();i++){JSONObject m=messages.optJSONObject(i);if(m!=null){TextView line=text(m.optString("text"),15,m.optString("senderId").isEmpty()?MUTED:INK);root.addView(line);gap(4);}}
        if(value.optBoolean("requiresPlatonicAcknowledgement")){root.addView(text("Before sending messages",18,INK));root.addView(text("Wedaj is strictly for platonic friendship. Do not use messages to seek dating, romance, sexual contact or private-room meetups.",14,MUTED));Button agree=button("I agree and continue",true);root.addView(agree);agree.setOnClickListener(v->api("POST","/api/native/conversations/"+id+"/acknowledge",json("agree",true),(ack,ackError)->{if(ackError!=null){if(ackError.startsWith("Complete your profile")){new AlertDialog.Builder(this).setMessage(ackError).setNegativeButton("Later",null).setPositiveButton("Open profile",(d,w)->showProfile()).show();}else toast(ackError);}else openChat(id);}));}
        else{EditText compose=input("Write a message",false);root.addView(compose);Button send=button("Send",true);root.addView(send);send.setOnClickListener(v->{api("POST","/api/native/conversations/"+id,json("text",compose.getText().toString()),(sent,err)->{if(err!=null&&sent.has("warning")){new AlertDialog.Builder(this).setMessage(sent.optString("warning")).setNegativeButton("Cancel",null).setPositiveButton("Send anyway",(d,w)->{JSONObject confirmed=json("text",compose.getText().toString());try{confirmed.put("confirmed",true);}catch(Exception ignored){}api("POST","/api/native/conversations/"+id,confirmed,(x,e)->{if(e!=null)toast(e);else openChat(id);});}).show();}else if(err!=null)toast(err);else openChat(id);});});}
        Button back=button("Back to messages",false);root.addView(back);back.setOnClickListener(v->{tab="messages";showHome();});
    });}

    private void showProfile(){
        api("GET","/api/native/profile",null,(value,error)->{
            if(error!=null){root.addView(text(error,14,Color.RED));return;}
            JSONObject user=value.optJSONObject("user"), profile=value.optJSONObject("profile"); if(user==null)return;
            userName=user.optString("name",userName);userRole=user.optString("role",userRole);
            TextView title=text("Your profile",22,INK);title.setTypeface(null,Typeface.BOLD);root.addView(title);
            root.addView(text("Identity review: "+user.optString("verificationStatus"),15,MUTED));
            if(!user.optString("verificationStatus").equals("APPROVED")){Button verify=button("Complete identity check",true);root.addView(verify);verify.setOnClickListener(v->showVerification());}
            EditText name=input("First name",false);name.setText(user.optString("name"));root.addView(name);
            if("COMPANION".equals(userRole)){
                if(profile==null){root.addView(text("Complete these details so people know what you offer.",14,MUTED));profile=new JSONObject();}
                EditText headline=input("Short profile headline",false);headline.setText(profile.optString("headline"));root.addView(headline);
                EditText bio=input("About you (at least 60 characters)",false);bio.setSingleLine(false);bio.setMinLines(4);bio.setText(profile.optString("bio"));root.addView(bio);
                EditText categories=input("Activity codes, comma separated",false);categories.setText(profile.optString("categories"));root.addView(categories);
                root.addView(text(categoryHelp(),12,MUTED));
                EditText areas=input("Areas, comma separated",false);areas.setText(profile.optString("areas"));root.addView(areas);
                EditText languages=input("Languages, comma separated",false);languages.setText(profile.optString("languages"));root.addView(languages);
                EditText rate=input("Hourly price in ETB",false);rate.setInputType(2);rate.setText(profile.optString("hourlyRate"));root.addView(rate);
                Button save=button("Save profile",true);root.addView(save);TextView status=text("",14,Color.RED);root.addView(status);
                save.setOnClickListener(v->{JSONObject data=json("name",name.getText().toString(),"bio",bio.getText().toString(),"headline",headline.getText().toString());try{data.put("categories",splitArray(categories.getText().toString()));data.put("areas",splitArray(areas.getText().toString()));data.put("languages",splitArray(languages.getText().toString()));data.put("hourlyRate",Integer.parseInt(rate.getText().toString()));}catch(Exception ignored){}api("PUT","/api/native/profile",data,(saved,err)->{if(err!=null)status.setText(err);else{toast("Profile saved. Your ID and photo must be approved before your profile appears.");showHome();}});});
                Button photo=button("Add or update profile photo",false);root.addView(photo);photo.setOnClickListener(v->{pendingPicker=3;pickImage();});
            } else {
                Button save=button("Save name",true);root.addView(save);save.setOnClickListener(v->api("PUT","/api/native/profile",json("name",name.getText().toString()),(saved,err)->{if(err!=null)toast(err);else{userName=name.getText().toString();toast("Profile saved.");}}));
            }
            Button logout=button("Sign out",false);root.addView(logout);logout.setOnClickListener(v->logout());
        });
    }
    private void logout(){FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token->api("DELETE","/api/native-push",json("token",token),(x,e)->finishLogout())).addOnFailureListener(error->finishLogout());}
    private void finishLogout(){api("POST","/api/native/auth",json("action","logout"),(x,e)->{prefs.edit().remove("cookie").apply();userName="";showLogin();});}
    private String categoryHelp(){JSONArray rows=nativeConfig.optJSONArray("categories");if(rows==null)return "";StringBuilder s=new StringBuilder("Activity codes: ");for(int i=0;i<rows.length();i++){JSONObject c=rows.optJSONObject(i);if(c!=null){if(s.length()>15)s.append(" · ");s.append(c.optString("key"));}}return s.toString();}
    private JSONArray splitArray(String raw){JSONArray a=new JSONArray();for(String part:raw.split(",")){String v=part.trim();if(!v.isEmpty())a.put(v);}return a;}

    private void showVerification(){
        beginScreen();header("Verify your identity","Wedaj reviews your ID and selfie to help keep meetings safe.");
        EditText birth=input("Date of birth (YYYY-MM-DD)",false);root.addView(birth);EditText trusted=input("Trusted contact phone (optional)",false);root.addView(trusted);
        TextView idLabel=text("No ID photo selected",14,MUTED), selfieLabel=text("No selfie selected",14,MUTED);
        Button id=button("Choose ID photo",false), selfie=button("Choose selfie",false);root.addView(id);root.addView(idLabel);root.addView(selfie);root.addView(selfieLabel);
        id.setOnClickListener(v->{pendingPicker=1;pickImage();});selfie.setOnClickListener(v->{pendingPicker=2;pickImage();});
        CheckBox consent=new CheckBox(this);consent.setText("I agree to the safety team reviewing my ID and selfie.");root.addView(consent);
        Button submit=button("Submit for review",true);root.addView(submit);Button back=button("Back",false);root.addView(back);back.setOnClickListener(v->{tab="profile";showHome();});
        submit.setOnClickListener(v->{if(pickedIdPhoto==null||pickedSelfie==null||!consent.isChecked()){toast("Choose both photos and agree to the review.");return;}uploadVerification(pickedIdPhoto,pickedSelfie,birth.getText().toString(),trusted.getText().toString(),(result,err)->{if(err!=null)toast(err);else{toast("ID sent for review.");pickedIdPhoto=null;pickedSelfie=null;tab="profile";showHome();}});});
    }
    private void pickImage(){try{Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.setType("image/*");intent.addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(intent,501);}catch(Exception e){toast("Couldn't open photos.");}}
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){super.onActivityResult(requestCode,resultCode,data);if(requestCode!=501||resultCode!=RESULT_OK||data==null||data.getData()==null)return;Uri uri=data.getData();if(pendingPicker==1)pickedIdPhoto=uri;else if(pendingPicker==2)pickedSelfie=uri;else if(pendingPicker==3)uploadProfilePhoto(uri);}

    private interface UploadDone {void accept(JSONObject value,String error);}
    private void uploadVerification(Uri id,Uri selfie,String birth,String trusted,UploadDone done){
        network.execute(()->{String error=null;JSONObject result=new JSONObject();HttpURLConnection c=null;String boundary="Wedaj"+System.currentTimeMillis();try{c=(HttpURLConnection)new URL(BASE+"/api/native/profile/verification").openConnection();c.setRequestMethod("POST");c.setDoOutput(true);c.setConnectTimeout(20000);c.setReadTimeout(30000);c.setRequestProperty("Content-Type","multipart/form-data; boundary="+boundary);String cookie=prefs.getString("cookie","");if(!cookie.isEmpty())c.setRequestProperty("Cookie",cookie);DataOutputStream out=new DataOutputStream(c.getOutputStream());writeField(out,boundary,"birthDate",birth);writeField(out,boundary,"trustedContact",trusted);writeField(out,boundary,"idConsent","true");writeFile(out,boundary,"idImage",id);writeFile(out,boundary,"selfie",selfie);out.writeBytes("--"+boundary+"--\r\n");out.close();int status=c.getResponseCode();InputStream stream=status<400?c.getInputStream():c.getErrorStream();StringBuilder text=new StringBuilder();if(stream!=null)try(BufferedReader r=new BufferedReader(new InputStreamReader(stream,"UTF-8"))){String line;while((line=r.readLine())!=null)text.append(line);}result=text.length()==0?new JSONObject():new JSONObject(text.toString());if(status>=400)error=result.optString("error","ID submission failed.");}catch(Exception e){error="Couldn't upload the ID photos. Check your connection and try again.";}finally{if(c!=null)c.disconnect();}JSONObject value=result;String message=error;runOnUiThread(()->done.accept(value,message));});
    }
    private void uploadProfilePhoto(Uri uri){network.execute(()->{String error=null;HttpURLConnection c=null;String boundary="Wedaj"+System.currentTimeMillis();try{c=(HttpURLConnection)new URL(BASE+"/api/native/profile/photo").openConnection();c.setRequestMethod("POST");c.setDoOutput(true);c.setConnectTimeout(20000);c.setReadTimeout(30000);c.setRequestProperty("Content-Type","multipart/form-data; boundary="+boundary);String cookie=prefs.getString("cookie","");if(!cookie.isEmpty())c.setRequestProperty("Cookie",cookie);DataOutputStream out=new DataOutputStream(c.getOutputStream());writeField(out,boundary,"consent","true");writeFile(out,boundary,"photo",uri);out.writeBytes("--"+boundary+"--\r\n");out.close();int status=c.getResponseCode();if(status>=400)error="Photo upload failed. Try a JPG, PNG or WEBP photo under 4 MB.";}catch(Exception e){error="Couldn't upload the photo. Check your connection.";}finally{if(c!=null)c.disconnect();}String message=error;runOnUiThread(()->{if(message!=null)toast(message);else toast("Photo sent for safety review.");});});}
    private void writeField(DataOutputStream out,String boundary,String name,String value)throws Exception{out.writeBytes("--"+boundary+"\r\nContent-Disposition: form-data; name=\""+name+"\"\r\n\r\n"+(value==null?"":value)+"\r\n");}
    private void writeFile(DataOutputStream out,String boundary,String name,Uri uri)throws Exception{String mime=getContentResolver().getType(uri);if(mime==null)mime="image/jpeg";out.writeBytes("--"+boundary+"\r\nContent-Disposition: form-data; name=\""+name+"\"; filename=\"upload.jpg\"\r\nContent-Type: "+mime+"\r\n\r\n");try(InputStream in=getContentResolver().openInputStream(uri)){byte[] buffer=new byte[8192];int n;while(in!=null&&(n=in.read(buffer))!=-1)out.write(buffer,0,n);}out.writeBytes("\r\n");}

    private void beginScreen(){root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(20,18,20,24);root.setBackgroundColor(BG);ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.addView(root);setContentView(scroll);}
    private void header(String title,String subtitle){TextView t=text(title,26,GREEN);t.setTypeface(null,Typeface.BOLD);root.addView(t);root.addView(text(subtitle,15,MUTED));gap(16);}
    private TextView text(String value,int size,int color){TextView v=new TextView(this);v.setText(value);v.setTextSize(size);v.setTextColor(color);v.setPadding(0,5,0,5);return v;}
    private EditText input(String hint,boolean secret){EditText v=new EditText(this);v.setSingleLine(!hint.contains("message"));v.setHint(hint);v.setTextSize(16);v.setPadding(14,10,14,10);v.setBackground(round(Color.WHITE,0xffdce5df,14));if(secret)v.setInputType(129);LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=8;v.setLayoutParams(p);return v;}
    private Button button(String label,boolean primary){Button b=new Button(this);b.setText(label);b.setAllCaps(false);b.setTextColor(primary?Color.WHITE:GREEN);b.setTextSize(14);b.setBackground(round(primary?GREEN:Color.WHITE,primary?GREEN:0xffdce5df,18));b.setPadding(10,4,10,4);LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=6;b.setLayoutParams(p);return b;}
    private Spinner spinner(String[] values){Spinner s=new Spinner(this);s.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,values));return s;}
    private LinearLayout card(){LinearLayout c=new LinearLayout(this);c.setOrientation(LinearLayout.VERTICAL);c.setPadding(16,12,16,12);c.setBackground(round(Color.WHITE,0xffe5ece7,18));return c;}
    private GradientDrawable round(int color,int stroke,int radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(radius*getResources().getDisplayMetrics().density);if(color==Color.WHITE)d.setStroke(1,stroke);return d;}
    private void gap(int dp){View v=new View(this);root.addView(v,new LinearLayout.LayoutParams(1,(int)(dp*getResources().getDisplayMetrics().density)));}
    private void hideKeyboard(){try{((InputMethodManager)getSystemService(Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(root.getWindowToken(),0);}catch(Exception ignored){}}
    private void toast(String value){android.widget.Toast.makeText(this,value,android.widget.Toast.LENGTH_LONG).show();}
    @Override protected void onDestroy(){super.onDestroy();network.shutdown();}
}
