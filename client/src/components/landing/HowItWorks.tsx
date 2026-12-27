export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
            Getting Started is Simple
          </h2>
          <p className="text-xl text-slate-600 max-w-3xl mx-auto">
            You need only a username and a password.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="text-2xl font-bold text-white">1</span>
            </div>
            <h3 className="text-xl font-semibold text-slate-900 mb-3">
              Create an Account
            </h3>
            <p className="text-slate-600">
              Use the random username button or write your own. Then set a
              password. You cannot recover a lost password.
            </p>
          </div>

          <div className="text-center">
            <div className="w-16 h-16 bg-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="text-2xl font-bold text-white">2</span>
            </div>
            <h3 className="text-xl font-semibold text-slate-900 mb-3">
              Choose Your Support
            </h3>
            <p className="text-slate-600">
              Select an approved counselor, join a group, or read the resource
              library.
            </p>
          </div>

          <div className="text-center">
            <div className="w-16 h-16 bg-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="text-2xl font-bold text-white">3</span>
            </div>
            <h3 className="text-xl font-semibold text-slate-900 mb-3">
              Start to Talk
            </h3>
            <p className="text-slate-600">
              Send messages under your username. Do not write details that can
              identify you.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
