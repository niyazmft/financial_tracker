<template>
  <div class="mx-auto w-full max-w-4xl px-4 pb-12 pt-6 md:px-8 md:pb-16 md:pt-10">
    <PageHeader
      eyebrow="Legal"
      title="Privacy Policy"
      subtitle="Last updated: January 25, 2026"
    />

    <Card>
      <template #content>
        <div class="space-y-8 text-sm leading-7 text-text-sub md:text-[0.95rem]">
          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              1. Introduction
            </h2>
            <p>FinTrack ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our personal finance management application.</p>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              2. Information We Collect
            </h2>
            <p>We collect information that you provide directly to us when you use the Service:</p>
            <ul class="ml-6 mt-2 list-disc space-y-1">
              <li><strong class="font-medium text-text-main">Account Information:</strong> When you register, we collect your email address and authentication credentials via our third-party provider (Firebase Authentication).</li>
              <li><strong class="font-medium text-text-main">Financial Data:</strong> We store the transaction data, budgets, savings goals, and subscription details that you voluntarily input or import into the application.</li>
              <li><strong class="font-medium text-text-main">Usage Data:</strong> We may collect anonymous information about how you access and use the Service, such as pages viewed and features used.</li>
            </ul>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              3. How We Use Your Information
            </h2>
            <p>We use the collected data for specific purposes:</p>
            <ul class="ml-6 mt-2 list-disc space-y-1">
              <li>To provide, operate, and maintain the FinTrack application.</li>
              <li>To personalize your dashboard and financial insights.</li>
              <li>To generate aggregated, anonymous statistics for internal analysis.</li>
              <li>To detect and prevent fraudulent activity.</li>
            </ul>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              4. Third-Party Services
            </h2>
            <p>We may share data with the following trusted third-party service providers solely for the purpose of operating our Service:</p>
            <ul class="ml-6 mt-2 list-disc space-y-1">
              <li><strong class="font-medium text-text-main">Google Firebase:</strong> For user authentication and hosting infrastructure.</li>
              <li><strong class="font-medium text-text-main">NocoDB:</strong> As our primary database for storing structured financial records.</li>
            </ul>
            <p class="mt-2 text-sm text-text-sub">
              We do not sell, trade, or rent your personal identification information to others.
            </p>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              5. Data Security
            </h2>
            <p>We implement appropriate technical and organizational security measures to protect your data. Your financial data is stored in secure databases, and all data transmission occurs over encrypted SSL/TLS connections. However, please be aware that no method of transmission over the internet is 100% secure.</p>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              6. Your Data Rights
            </h2>
            <p>Depending on your location, you may have the right to access, correct, or delete the personal data we hold about you. You can delete your financial data directly within the application or contact us to request full account deletion.</p>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              7. Contact Us
            </h2>
            <p>If you have any questions about this Privacy Policy, please contact us:</p>
            <p class="mt-2 font-medium text-primary">
              By email: <a
                href="mailto:support@fintrack.app"
                class="underline underline-offset-2"
              >support@fintrack.app</a>
            </p>
          </section>
        </div>

        <div class="mt-10 flex justify-start border-t border-border-base pt-6">
          <Button
            label="Back to Login"
            icon="pi pi-arrow-left"
            severity="secondary"
            outlined
            @click="router.push('/login')"
          />
        </div>
      </template>
    </Card>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';
import Card from 'primevue/card';
import Button from 'primevue/button';
import PageHeader from '../components/Shared/PageHeader.vue';

const router = useRouter();
</script>
